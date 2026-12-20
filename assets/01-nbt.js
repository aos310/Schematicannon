





























(function (global) {
  'use strict';

  var TAG = {
    END: 0, BYTE: 1, SHORT: 2, INT: 3, LONG: 4, FLOAT: 5, DOUBLE: 6,
    BYTE_ARRAY: 7, STRING: 8, LIST: 9, COMPOUND: 10, INT_ARRAY: 11, LONG_ARRAY: 12
  };

   
  function Reader(u8) {
    this.u8 = u8;
    this.dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    this.p = 0;
  }
  Reader.prototype.need = function (n) {
    if (this.p + n > this.dv.byteLength) throw new Error('NBT 数据意外结束');
  };
  Reader.prototype.u8v = function () { this.need(1); return this.dv.getUint8(this.p++); };
  Reader.prototype.i8 = function () { this.need(1); return this.dv.getInt8(this.p++); };
  Reader.prototype.u16 = function () { this.need(2); var v = this.dv.getUint16(this.p, false); this.p += 2; return v; };
  Reader.prototype.i16 = function () { this.need(2); var v = this.dv.getInt16(this.p, false); this.p += 2; return v; };
  Reader.prototype.i32 = function () { this.need(4); var v = this.dv.getInt32(this.p, false); this.p += 4; return v; };
  Reader.prototype.i64 = function () { this.need(8); var v = this.dv.getBigInt64(this.p, false); this.p += 8; return v; };
  Reader.prototype.f32 = function () { this.need(4); var v = this.dv.getFloat32(this.p, false); this.p += 4; return v; };
  Reader.prototype.f64 = function () { this.need(8); var v = this.dv.getFloat64(this.p, false); this.p += 8; return v; };
  Reader.prototype.bytes = function (n) {
    this.need(n);
    var v = new Uint8Array(this.u8.buffer, this.u8.byteOffset + this.p, n);
    this.p += n;
    return v;
  };
  Reader.prototype.str = function () {
    var n = this.u16();
    var raw = this.bytes(n);
    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(raw);
     
    var s = '', i = 0;
    while (i < raw.length) {
      var c = raw[i++];
      if (c < 0x80) s += String.fromCharCode(c);
      else if (c < 0xE0) s += String.fromCharCode(((c & 31) << 6) | (raw[i++] & 63));
      else if (c < 0xF0) s += String.fromCharCode(((c & 15) << 12) | ((raw[i++] & 63) << 6) | (raw[i++] & 63));
      else { var cp = ((c & 7) << 18) | ((raw[i++] & 63) << 12) | ((raw[i++] & 63) << 6) | (raw[i++] & 63);
             cp -= 0x10000; s += String.fromCharCode(0xD800 + (cp >> 10), 0xDC00 + (cp & 1023)); }
    }
    return s;
  };

   
  function payload(r, type) {
    switch (type) {
      case TAG.BYTE:   return r.i8();
      case TAG.SHORT:  return r.i16();
      case TAG.INT:    return r.i32();
      case TAG.LONG:   return r.i64();
      case TAG.FLOAT:  return r.f32();
      case TAG.DOUBLE: return r.f64();
      case TAG.BYTE_ARRAY: {
        var n = r.i32();
        if (n < 0) throw new Error('NBT Byte_Array 长度非法');
         
        return new Uint8Array(r.bytes(n));
      }
      case TAG.STRING: return r.str();
      case TAG.LIST: {
        var et = r.u8v(), len = r.i32();
        if (len < 0) throw new Error('NBT List 长度非法');
        var arr = new Array(len);
        for (var i = 0; i < len; i++) arr[i] = payload(r, et);
        return arr;
      }
      case TAG.COMPOUND: {
        var obj = Object.create(null);
        for (;;) {
          var t = r.u8v();
          if (t === TAG.END) break;
          var name = r.str();
          obj[name] = payload(r, t);
        }
        return obj;
      }
      case TAG.INT_ARRAY: {
        var ni = r.i32(), ia = new Int32Array(Math.max(0, ni));
        for (var j = 0; j < ni; j++) ia[j] = r.i32();
        return ia;
      }
      case TAG.LONG_ARRAY: {
        var nl = r.i32(), la = new Array(Math.max(0, nl));
        for (var k = 0; k < nl; k++) la[k] = r.i64();
        return la;
      }
      default: throw new Error('未知 NBT 标签类型: ' + type);
    }
  }

   

   
  function parse(u8) {
    if (!(u8 instanceof Uint8Array)) u8 = new Uint8Array(u8);
    var r = new Reader(u8);
    var t = r.u8v();
    if (t === TAG.END) return Object.create(null);
    r.str();                        
    return payload(r, t);
  }

  





  async function decompress(u8) {
    if (!(u8 instanceof Uint8Array)) u8 = new Uint8Array(u8);
    if (u8.length < 2 || u8[0] !== 0x1f || u8[1] !== 0x8b) return u8;  
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('当前浏览器不支持 DecompressionStream，请改用 Chrome / Edge / Firefox 打开本页');
    }
    var ds = new DecompressionStream('gzip');
    var stream = new Blob([u8]).stream().pipeThrough(ds);
    var buf = await new Response(stream).arrayBuffer();
    var out = new Uint8Array(buf);
    // v86：gzip 尾部 ISIZE 校验。个别手机浏览器在大文件（>16MB）时
    // DecompressionStream 可能静默截断输出，导致 NBT 尾部方块数据丢失
    // （表现为"投影顶部一大段变空气"）。长度不符时明确报错。
    if (u8.length > 18) {
      var isize = ((u8[u8.length - 4]) | (u8[u8.length - 3] << 8) |
                   (u8[u8.length - 2] << 16) | (u8[u8.length - 1] << 24)) >>> 0;
      if (isize > 0 && out.length !== isize) {
        throw new Error('解压不完整：得到 ' + out.length + ' / 应为 ' + isize +
          ' 字节。当前浏览器解压被截断，请改用 Chrome / Edge / Firefox 打开本页');
      }
    }
    return out;
  }

   
  async function parseCompressed(u8) {
    return parse(await decompress(u8));
  }

  global.NBT = { TAG: TAG, parse: parse, decompress: decompress, parseCompressed: parseCompressed };
  if (typeof module === 'object' && module.exports) module.exports = global.NBT;
})(typeof globalThis !== 'undefined' ? globalThis : this);
