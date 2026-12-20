<?php
















declare(strict_types=1);



const MAX_UPLOAD = 120 * 1024 * 1024;           
const UPLOAD_DIR = __DIR__ . '/litematic';
const DEMO_NAME  = '__demo__';
$ASSETS = __DIR__ . '/assets';

if (!is_dir(UPLOAD_DIR)) { @mkdir(UPLOAD_DIR, 0755, true); }

@file_put_contents(UPLOAD_DIR . '/.htaccess',
    "Options -Indexes -ExecCGI\nRemoveHandler .php .phtml .php3 .php5 .php7 .phar .cgi .pl .py .sh\n" .
    "AddType text/plain .php .phtml .php3 .php5 .php7 .phar .cgi .pl .py .sh\n" .
    "<FilesMatch \"\\.(?i:php|phtml|phar|cgi|pl|py|sh|exe|bat|cmd)$\">\nRequire all denied\n</FilesMatch>\n");
@file_put_contents(UPLOAD_DIR . '/index.php', '<?php http_response_code(403); exit;');

function json_out($data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
 
function safe_name(string $raw): string {
    $n = str_replace('\\', '/', $raw);
    $n = basename($n);
    $n = preg_replace('/[\x00-\x1F\x7F]/u', '_', $n) ?? '';
    $n = preg_replace('/[<>:"|?*]/u', '_', $n) ?? '';
    $n = trim($n, " .");
    if ($n === '' || $n === '.' || $n === '..') $n = 'unnamed';
    
    if (preg_match('/\.(php\d?|phtml|phar|cgi|pl|py|sh|exe|bat|cmd|com|js|htm|html|svg)$/i', $n)) {
        $n .= '.txt';
    }
    
    if (strlen($n) > 200) {
        $out = ''; $len = 0;
        foreach (preg_split('//u', $n, -1, PREG_SPLIT_NO_EMPTY) ?: [] as $ch) {
            $k = strlen($ch);
            if ($len + $k > 200) break;
            $out .= $ch; $len += $k;
        }
        $n = $out !== '' ? $out : 'unnamed';
    }
    return $n;
}
function human_size(int $b): string {
    if ($b >= 1048576) return round($b / 1048576, 1) . ' MB';
    if ($b >= 1024) return round($b / 1024) . ' KB';
    return $b . ' B';
}
function demo_path(): ?string {
    global $ASSETS;
    foreach (['demo.litematic', '示例.litematic'] as $f) {
        if (is_file($ASSETS . '/' . $f)) return $ASSETS . '/' . $f;
    }
    return null;
}

$api = isset($_GET['api']) ? (string)$_GET['api'] : '';

 
if ($api !== '') {
    switch ($api) {
        case 'ping':
            json_out(['ok' => true, 'php' => true, 'dir' => 'litematic', 'version' => '1.0']);

        case 'list':
            $files = [];
            foreach (scandir(UPLOAD_DIR) ?: [] as $f) {
                if ($f === '.' || $f === '..' || $f === '.htaccess' || $f === 'index.php') continue;
                $p = UPLOAD_DIR . '/' . $f;
                if (!is_file($p)) continue;
                $files[] = ['name' => $f, 'size' => human_size((int)filesize($p)),
                            'bytes' => (int)filesize($p), 'time' => date('Y-m-d H:i', filemtime($p))];
            }
            usort($files, fn($a, $b) => strcmp($b['time'], $a['time']));
            json_out(['ok' => true, 'files' => $files, 'count' => count($files)]);

        case 'upload':
            if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_out(['ok' => false, 'error' => '需要 POST'], 405);
            if (empty($_FILES['file'])) json_out(['ok' => false, 'error' => '没有收到文件'], 400);
            $f = $_FILES['file'];
            if (is_array($f['error'])) json_out(['ok' => false, 'error' => '不支持多文件字段'], 400);
            if ($f['error'] !== UPLOAD_ERR_OK) json_out(['ok' => false, 'error' => '上传错误码 ' . $f['error']], 400);
            if ($f['size'] > MAX_UPLOAD) json_out(['ok' => false, 'error' => '文件超过 120MB 上限'], 413);
            $name = safe_name((string)($f['name'] ?: 'unnamed'));
            $dest = UPLOAD_DIR . '/' . $name;
            
            if (file_exists($dest)) {
                $dot = strrpos($name, '.');
                $base = $dot === false ? $name : substr($name, 0, $dot);
                $ext  = $dot === false ? '' : substr($name, $dot);
                for ($i = 2; $i < 1000; $i++) {
                    $cand = UPLOAD_DIR . '/' . $base . '_' . $i . $ext;
                    if (!file_exists($cand)) { $dest = $cand; $name = $base . '_' . $i . $ext; break; }
                }
            }
            if (!move_uploaded_file($f['tmp_name'], $dest)) {
                
                if (!@rename($f['tmp_name'], $dest)) json_out(['ok' => false, 'error' => '保存失败，请检查 litematic/ 目录写权限'], 500);
            }
            @chmod($dest, 0644);
            json_out(['ok' => true, 'name' => $name, 'size' => human_size((int)filesize($dest))]);

        case 'get':
            $n = (string)($_GET['name'] ?? '');
            if ($n === DEMO_NAME) {
                $p = demo_path();
                if (!$p) json_out(['ok' => false, 'error' => '示例文件缺失'], 404);
            } else {
                $n = safe_name($n);
                $p = UPLOAD_DIR . '/' . $n;
                if (!is_file($p)) json_out(['ok' => false, 'error' => '文件不存在'], 404);
            }
            header('Content-Type: application/octet-stream');
            header('Content-Length: ' . filesize($p));
            header('X-Content-Type-Options: nosniff');
            header('Cache-Control: no-store');
            readfile($p);
            exit;

        case 'delete':
            $n = safe_name((string)($_GET['name'] ?? ''));
            $p = UPLOAD_DIR . '/' . $n;
            if (!is_file($p)) json_out(['ok' => false, 'error' => '文件不存在'], 404);
            if (!@unlink($p)) json_out(['ok' => false, 'error' => '删除失败，请检查权限'], 500);
            json_out(['ok' => true]);

        default:
            json_out(['ok' => false, 'error' => '未知接口'], 404);
    }
}

 
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
?><!DOCTYPE html>
<html lang="zh-CN" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>拾木空间 · Litematic 投影预览</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%234f7cff'/%3E%3Cpath d='M32 12 52 23v18L32 52 12 41V23z' fill='none' stroke='white' stroke-width='4'/%3E%3Cpath d='M12 23l20 11 20-11M32 34v18' stroke='white' stroke-width='4' fill='none'/%3E%3C/svg%3E">
<link rel="stylesheet" href="assets/style.css">
<link rel="stylesheet" href="assets/world.css">
</head>
<body>
<canvas id="bg-effect" style="position:fixed;inset:0;z-index:0;pointer-events:none"></canvas>
<div id="app">
   
  <div id="drawerMask"></div>

   
  <aside class="side left glass" id="leftSide">
     
    <div class="drawerActions" id="drawerActions">
      <div class="sect">画布工具</div>
      <button class="tb" id="drawerClose">关闭侧栏</button>
      <button class="tb" data-proxy="undoBtn">撤销</button>
      <button class="tb" data-proxy="redoBtn">重做</button>
      <button class="tb" data-proxy="freecamBtn">自由视角</button>
      <button class="tb" data-proxy="exportBtn">导出投影</button>
      <button class="tb" data-proxy="csvBtn">CSV</button>
      <button class="tb" data-proxy="guideBtn">操作指引</button>
      <button class="tb" data-proxy="themeBtn">明暗</button>
      <button class="tb" data-proxy="resetBtn">复位视角</button>
      <button class="tb" data-proxy="shotBtn">导出截图</button>
      <button class="tb" data-proxy="fullBtn">全屏</button>
      <button class="tb" data-proxy="panelToggle">材质面板</button>
    </div>
    <div class="brand">
      <div class="logo">L</div>
      <div><h1>拾木空间 <span id="appVer" style="font-size:11px;font-weight:600;opacity:.65;vertical-align:middle"></span></h1><p>真实材质 · WebGL · 零依赖</p></div>
    </div>
    <span class="badge off" id="srvBadge"><i></i>检测中…</span>
    <div class="note" id="uploadNote">正在连接服务器…</div>

    <div class="sect">打开文件</div>
    <button class="btn primary" id="pickBtn">选择投影文件</button>
    <button class="btn" id="demoBtn">加载内置示例</button>
    <input type="file" id="file" multiple accept=".litematic,.schem,.schematic,.nbt,.mcstructure,.zip,.png,.jpg,.webp,.txt" hidden>

    <div class="sect">服务器文件 <span id="srvCount" style="color:var(--muted)">0</span></div>
    <div class="listhead"><b style="font-size:11px;color:var(--sub);font-weight:500">litematic/ 文件夹</b>
      <button class="btn mini" id="refreshBtn">刷新</button></div>
    <div id="fileList"><div class="empty">正在读取…</div></div>

    <div class="sect">工具 <span class="sectTip">快捷键 V B M R E</span></div>
    <div id="toolSaddle">
      <button class="tool on" data-tool="select" title="选择 (V)"><span>选择</span></button>
      <button class="tool" data-tool="box" title="框选选区 (B)"><span>框选选区</span></button>
      <button class="tool" data-tool="measure" title="测量距离 (M)"><span>测量距离</span></button>
      <button class="tool" data-tool="transform" title="镜像 / 旋转 (R)"><span>镜像旋转</span></button>
      <button class="tool" data-tool="explode" title="分层查看 (E)"><span>分层查看</span></button>
      <button class="tool" data-tool="move" title="移动工具暂未开放"><span>移动</span></button>
    </div>

    <div class="sect">查看控制</div>
    <div class="swrow"><span>地面网格</span><label class="sw"><input type="checkbox" id="swGrid" checked><span></span></label></div>
    <div class="swrow"><span>包围盒</span><label class="sw"><input type="checkbox" id="swBox" checked><span></span></label></div>
    <div class="swrow"><span>光环境遮蔽</span><label class="sw"><input type="checkbox" id="swAO"><span></span></label></div>
    <div class="aoWarn hidden" id="aoWarn">提示：若是大型建筑（＞50 万方块），不建议开启光环境遮蔽</div>
    <div class="swrow"><span>自动旋转</span><label class="sw"><input type="checkbox" id="swSpin"><span></span></label></div>
    <div class="swrow"><span>仅看单层</span><label class="sw"><input type="checkbox" id="swSingle"><span></span></label></div>
    <div class="swrow"><span>往上展示（隐藏下层）</span><label class="sw"><input type="checkbox" id="swSlice"><span></span></label></div>

    <div class="sect">分层查看</div>
    <div class="layerhead"><span id="layerLabel">第 1 / 1 层</span><span id="layerHint">全部</span></div>
    <input type="range" id="layer" min="0" max="0" value="0">
    <div class="liftrow"><span>底部抬升</span><b id="liftLabel">2 格</b></div>
    <input type="range" id="lift" min="0" max="12" step="1" value="2">
    <div class="tip">模型整体抬高，避免最底层被地面网格吞掉；拖动实时生效、不重建网格。</div>

    <div class="sect">视图</div>
    <div class="btnrow" id="bgPresets">
      <button class="chip on" data-bg="0">纯黑</button><button class="chip" data-bg="1">石墨</button>
      <button class="chip" data-bg="2">云白</button><button class="chip" data-bg="3">天空</button>
    </div>
    <div class="btnrow" id="gizmoBtns">
      <button class="chip" data-view="front">正</button><button class="chip" data-view="side">侧</button>
      <button class="chip" data-view="top">顶</button><button class="chip on" data-view="iso">等轴</button>
    </div>
    <div class="sect">操作提示</div>
    <div class="note">左键拖动旋转 · 滚轮缩放 · 右键/Shift 拖动平移<br>触屏：单指旋转 · 双指缩放/平移<br><b>单击</b>方块选中；材质清单显示中文与真实材质</div>
  </aside>

   
  <main id="stage" class="glass">
    <canvas id="gl"></canvas>
     
    <button class="tb" id="freecamBtnMobile" title="自由视角：旁观者 / 创造">自由视角</button>
    <button class="tb" id="drawerBtn">工具侧栏</button>
    <div id="drawerHint">工具都在侧栏，点右上角打开</div>
    <div id="topbar">
      <div class="titlecard glass">
        <h2 id="mName">尚未载入投影</h2>
        <div class="meta">
          <span>作者 <b id="mAuthor">—</b></span>
          <span>尺寸 <b id="mSize">—</b></span>
          <span>格式 <b id="mFormat">—</b></span>
        </div>
      </div>
      <a class="friendlink" href="https://aos.xbjstd.cn:167/" target="_blank" rel="noopener noreferrer" title="免费 MC 整合包下载">免费MC整合包下载</a>
      <div class="topacts">
        <button class="tb" id="undoBtn" title="撤销 (Ctrl+Z)">撤销</button>
        <button class="tb" id="redoBtn" title="重做 (Ctrl+Shift+Z)">重做</button>
        <button class="tb" id="freecamBtn" title="自由视角：旁观者 / 创造">自由视角</button>
        <button class="tb" id="exportBtn" title="导出为标准 .litematic">导出投影</button>
        <button class="tb" id="csvBtn" title="材质清单 CSV">CSV</button>
        <button class="tb" id="guideBtn" title="操作指引">?</button>
        <button class="tb" id="themeBtn" title="切换明暗模式">明暗</button>
        <button class="tb panelToggle" id="panelToggle" title="打开面板">面板</button>
      </div>
    </div>

    <div id="hud">
      <span class="hchip">方块 <b id="sBlocks">0</b></span>
      <span class="hchip">种类 <b id="sTypes">0</b></span>
      <span class="hchip">区域 <b id="sRegions">0</b></span>
      <span class="hchip">顶点 <b id="sVerts">0</b></span>
      <span class="hchip">可见面 <b id="mFaces">0</b></span>
    </div>

    <div id="drop">
      <div class="dropcard glass">
        <div class="big"></div>
        <h3>把投影拖进来</h3>
        <p>支持 <b>.litematic / .schem / .nbt</b><br>自动解析并在浏览器内 3D 渲染，文件不会外传</p>
        <div id="dropzone">松开鼠标即可载入 · 或点击左侧「选择投影文件」</div>
      </div>
    </div>

    <div id="prog"><span id="progTxt">分块加载中…</span><span class="ptrack"><i id="progBar"></i></span></div>
    <div id="toolbar">
      <button class="tb" id="resetBtn">复位视角</button>
      <button class="tb" id="shotBtn">导出截图</button>
      <button class="tb" id="fullBtn">全屏</button>
    </div>

     
    <div id="selPanel" class="glass hidden">
      <div class="selHead"><b>选中的方块</b><button id="selClose" title="取消选中">×</button></div>
      <div class="selName" id="selName">—</div>
      <div class="selId" id="selId">—</div>
      <div class="selMeta" id="selMeta">—</div>
      <div class="selBtns">
        <button class="btn mini primary" id="selReplace">替换此方块</button>
        <button class="btn mini" id="selReplaceAll">替换全部同类</button>
      </div>
    </div>

     
    <div id="explodeBar" class="glass hidden">
      <b>分层查看</b><span>每层拉开间距 · 松开滑杆后重新渲染</span>
      <input type="range" id="exRange" min="0" max="4" step="0.1" value="1.2">
      <b id="exLabel">1.2</b>
      <button class="tb" id="exClose">退出</button>
    </div>

     
    <div id="mobileTabs">
      <button class="mtab on" data-rp="mat">材质</button>
      <button class="mtab" data-rp="sel">选区</button>
      <button class="mtab" data-rp="view">视图</button>
      <button class="mtab mclose" id="panelClose">收起</button>
    </div>
  </main>

   
  <aside class="side right glass" id="rightSide">
  <button class="tb" id="panelCloseTop" title="关闭面板">关闭</button>
    <div class="sect">模型统计</div>
    <div class="kv">
      <div><label>方块总数</label><b id="sBlocks2">0</b></div>
      <div><label>方块种类</label><b id="sTypes2">0</b></div>
      <div><label>投影区域</label><b id="sRegions2">0</b></div>
      <div><label>三角顶点</label><b id="sVerts2">0</b></div>
    </div>

    <div class="rtabs" id="rTabs">
      <button class="rtab" data-rp="sel">选区</button>
      <button class="rtab on" data-rp="mat">材质</button>
      <button class="rtab" data-rp="view">视图</button>
    </div>

     
    <div class="rpanel hidden" id="panelSel">
      <div class="sect">当前选择状态 <span class="sectTip" id="toolName">选择</span></div>
      <div id="selStatus" class="statusbox">点画布里的方块开始选择</div>
      <div class="btnrow wrap" id="selOps">
        <button class="btn mini primary" id="btnRepSel">替换选中</button>
        <button class="btn mini danger" id="btnDelSel">删除选中</button>
        <button class="btn mini" id="btnClrSel">清空选择</button>
      </div>

      <div class="sect">选择扩展</div>
      <div class="btnrow wrap" id="selExtend">
        <button class="btn mini" id="btnExtMat">相同材质</button>
        <button class="btn mini" id="btnExtY">同 Y 层</button>
        <button class="btn mini" id="btnExtConn">连通块</button>
      </div>

      <div class="sect">对选区的可见性</div>
      <div class="btnrow wrap" id="selVisible">
        <button class="btn mini" id="btnHideSel">隐藏选中</button>
        <button class="btn mini" id="btnOnlySel">只显示选中</button>
        <button class="btn mini" id="btnOnlyLayer">只看该层</button>
        <button class="btn mini" id="btnToLayer">到该层</button>
        <button class="btn mini" id="btnShowAll">全部显示</button>
      </div>

      <div id="boxBlock" class="hidden">
        <div class="sect">框选结果</div>
        <div class="kv2"><span>首块</span><b id="boxFirst">待定</b><span>末块</span><b id="boxLast">待定</b>
          <span>框内方块</span><b id="boxCount">0</b></div>
        <div class="btnrow wrap">
          <button class="chip" id="boxAdd">加选</button><button class="chip" id="boxSub">减选</button>
          <button class="btn mini primary" id="btnRepBox">替换框选</button>
          <button class="btn mini danger" id="btnDelBox">删除框选</button>
          <button class="btn mini" id="btnClrBox">清空框选</button>
          <button class="btn mini primary" id="btnExpBox">导出框选</button>
        </div>
      </div>

      <div id="measureBlock" class="hidden">
        <div class="sect">测量结果</div>
        <div class="kv2"><span>起点 A</span><b id="mA">待取</b><span>终点 B</span><b id="mB">待取</b>
          <span>跨度尺寸</span><b id="mSpan">—</b><span>中间间隔</span><b id="mGap">—</b></div>
        <div class="btnrow wrap">
          <button class="btn mini" id="btnClrMeasure">清除测量</button>
          <button class="btn mini" id="btnExitMeasure">退出测量</button>
        </div>
        <div class="tip">测量只产生辅助线，不改变投影内容。</div>
      </div>

      <div id="transformBlock" class="hidden">
        <div class="sect">镜像 / 旋转（整个投影）</div>
        <div class="btnrow wrap">
          <button class="chip" id="tfX">沿 X 镜像</button><button class="chip" id="tfY">沿 Y 镜像</button>
          <button class="chip" id="tfZ">沿 Z 镜像</button>
          <button class="chip" id="tf90">旋转 90°</button><button class="chip" id="tf180">旋转 180°</button>
          <button class="chip" id="tf270">旋转 270°</button>
        </div>
        <div class="tip">结构变换会改变投影坐标，执行前二次确认，可用 Ctrl+Z 撤销。</div>
      </div>
    </div>

     
    <div class="rpanel" id="panelMat">
      <div class="sect">材质清单 <span class="sectTip">中文 · 真实材质</span></div>
      <input id="matSearch" class="search" type="text" placeholder="搜索中文名 / block id，如 石头 / spruce" autocomplete="off">
      <div class="btnrow" id="matSort">
        <button class="chip on" data-sort="count">数量</button>
        <button class="chip" data-sort="name">名称</button>
        <button class="chip" id="btnCsv">清单 CSV</button>
      </div>
      <div class="btnrow" id="matGroup">
        <button class="chip on" data-group="all">全部</button>
        <button class="chip" data-group="main">主料</button>
        <button class="chip" data-group="second">次料</button>
        <button class="chip" data-group="part">零件</button>
      </div>
      <div id="stats"><div class="empty">载入投影后显示</div></div>
      <div class="matfoot"><span id="matChecked">已核对 0 项</span><span class="tip">点击材质高亮同类；批量替换请先选中方块</span></div>
    </div>

     
    <div class="rpanel hidden" id="panelView">
      <div class="sect">画布背景</div>
      <div class="btnrow wrap" id="bgPresets2">
        <button class="chip" data-bg="0">深空</button><button class="chip" data-bg="1">石墨</button>
        <button class="chip on" data-bg="2">云白</button><button class="chip" data-bg="3">天空</button>
      </div>
      <div class="sect">快速切换视角</div>
      <div class="btnrow wrap" id="gizmoBtns2">
        <button class="chip" data-view="front">正视</button><button class="chip" data-view="side">侧视</button>
        <button class="chip" data-view="top">俯视</button><button class="chip on" data-view="iso">等轴</button>
      </div>
      <div class="sect">渲染说明</div>
      <div class="note">
        按官方方块模型渲染：楼梯 / 半砖 / 栅栏 / 玻璃板 / 灯笼 / 链条<br>
        等不完整方块形状与贴图精确还原。<br>
        <b>流体</b>按 level 生成 8 级渐层高度，顶面静水、侧面流水，相邻自动剔面。<br>
        光环境遮蔽默认关闭，可在「查看控制」里手动开启。<br>
        分块渐进加载：边加载边显示，大投影不卡界面。<br>
        材质缩略图用真实贴图，在渲染完成后的空闲期逐项生成。
      </div>
    </div>
  </aside>
</div>

 
<div id="bsModal" class="modal hidden">
  <div class="bsCard glass">
    <div class="bsHead"><b id="bsTitle">选择替换方块</b><button id="bsClose" title="关闭">×</button></div>
    <div class="bsHint" id="bsHint">选择要替换成的方块</div>
    <input id="bsSearch" type="text" placeholder="搜索中文名或英文 id，例如：石头 / stone / 楼梯" autocomplete="off">
    <div class="bsCats" id="bsCats">
      <button class="bsCat on" data-cat="all">全部</button>
      <button class="bsCat" data-cat="building">建筑</button>
      <button class="bsCat" data-cat="natural">自然</button>
      <button class="bsCat" data-cat="colored">染色</button>
      <button class="bsCat" data-cat="functional">功能</button>
      <button class="bsCat" data-cat="redstone">红石</button>
    </div>
    <div class="bsGrid" id="bsGrid"></div>
    <div class="bsFoot"><span id="bsCount">—</span><button class="btn mini" id="bsCancel">取消</button></div>
  </div>
</div>

 
<div id="guideModal" class="modal hidden">
  <div class="bsCard glass">
    <div class="bsHead"><b>操作指引 · 拾木空间同款</b><button id="guideClose" title="关闭">×</button></div>
    <div class="guideBody">
      <div class="sect">基础视角</div>
      <div class="note">左键拖动旋转 3D 视角 · 滚轮缩放 · 右键拖动平移；触屏单指旋转、双指缩放/平移。点击右侧 Gizmo 快速切正/侧/顶视角。</div>
      <div class="sect">选择与查看</div>
      <div class="note">用「选择」工具点击方块可查看中文名、ID、坐标与状态属性；在选区面板替换、删除、隐藏。Ctrl 点击可加选。</div>
      <div class="sect">框选 / 测量</div>
      <div class="note">框选工具点两个对角方块定义长方体选区，可加选/减选，框内方块可整体替换或删除。测量工具点两点得到跨度尺寸与中间间隔，只画辅助线不改投影。</div>
      <div class="sect">编辑操作</div>
      <div class="note">替换、删除、镜像/旋转都可用 Ctrl+Z 撤销、Ctrl+Shift+Z 重做。镜像/旋转作用于整个投影，执行前二次确认。分层查看把每一层拉开间距，方块全部可见，只读查看。</div>
      <div class="sect">材质与导出</div>
      <div class="note">材质清单显示中文名、真实材质缩略图、数量与占比，可搜索、按数量/名称排序、按主料/次料/零件分组、勾选已核对、导出 CSV。点击材质高亮画布同类方块；导出投影生成标准 .litematic。</div>
      <div class="sect">移动端</div>
      <div class="note">竖屏：工具鞍在画布左侧、面板从底部升起（材质/选区/视图三个页签）；横屏：面板从右侧滑入。触屏选中方块后从「选区」面板执行替换、删除、隐藏。</div>
      <div class="sect">创造模式 · 电脑键位（对齐 OpusMC）</div>
      <div class="note">点画面锁定鼠标（光标隐藏，Esc 退出）· 左键挖 / 右键放（按住连续）· 中键取色 · 滚轮或 1~9 切快捷栏 · WASD 走动 · 空格跳（双击切飞行）· 双击 W 冲刺 · Shift 潜行（飞行时下降）· Ctrl 加速 · E 背包 · Q 丢出手持 · F 切飞行 · F1 隐藏 HUD · F3 调试屏 · F5 第三人称（暂无玩家模型）</div>
      <div class="sect">创造模式 · 手机按键（FCL 布局）</div>
      <div class="note">左下 WASD 十字；右下 挖 / 放 / 取 + 跳 / 潜 / 冲；右上 退出 / 背包。除按键外整屏都能拖动转视角。点左上 HUD 的「键位」进入编辑：拖动改位置、双击改大小，「重置」恢复默认，布局记在本机。</div>
      <div class="sect">快捷键</div>
      <div class="note">V 选择 · B 框选 · M 测量 · R 镜像/旋转 · E 分层查看 · Delete 删除选中 · Ctrl+Z 撤销 · Ctrl+Shift+Z 重做 · Esc 取消</div>
    </div>
    <div class="bsFoot"><span>拾木空间 · 零依赖本地运行</span><button class="btn mini primary" id="guideOk">知道了，开始创作</button></div>
  </div>
</div>

 
<div id="confirmModal" class="modal hidden">
  <div class="bsCard glass small">
    <div class="bsHead"><b id="cfTitle">确认操作</b><button id="cfClose" title="关闭">×</button></div>
    <div class="bsHint" id="cfHint">此操作会影响整个投影结构</div>
    <div class="bsFoot"><span class="tip">执行后可用 Ctrl+Z 撤销</span>
      <button class="btn mini" id="cfCancel">取消</button>
      <button class="btn mini danger" id="cfOk">确定</button></div>
  </div>
</div>

 
<div id="aoModal" class="modal hidden">
  <div class="bsCard glass small">
    <div class="bsHead"><b>开启光环境遮蔽</b></div>
    <div class="bsHint" id="aoMHint">开启后会同时启用光环境遮蔽与阴影，方块明暗更有立体感。若是大型建筑（＞50 万方块），不建议开启，重建可能较慢。</div>
    <div class="bsFoot"><button class="btn mini" id="aoMCancel">取消</button>
      <button class="btn mini danger" id="aoMOk">开启</button></div>
  </div>
</div>

<div id="loading"><div class="loadcard glass"><div class="spinner"></div><div id="loadtxt">正在处理…</div></div></div>
<div id="toast" class="glass ok"></div>

 
<div id="fcModal" class="modal hidden">
  <div class="bsCard glass small">
    <div class="bsHead"><b>自由视角</b><button id="fcModalClose" title="关闭">×</button></div>
    <div class="bsHint">选择视角模式。旁观者与 Java 版一致：自由飞行、穿墙观察，不改动投影内容。</div>
    <div class="fcModes">
      <button class="fcMode" id="fcModeSpectator">
        <b>1　旁观者</b>
        <span>WASD / 摇杆移动 · 空格 / Shift 升降 · Ctrl 加速 · 滚轮调速 · 点击锁定鼠标</span>
      </button>
      <button class="fcMode" id="fcModeCreative">
        <b>2　创造</b>
        <span>像原版一样玩：走路/飞行 · E 打开背包 · 左键挖 · 右键放 · 自动存档 · 导出 1.21.11</span>
      </button>
    </div>
  </div>
</div>

 
<div id="fcOverlay" class="hidden">
  <div id="fcLook"></div>
  <div id="fcCrosshair"></div>
  <div id="fcHud" class="glass">旁观者</div>
  <div id="fcTip" class="glass"></div>
  <div id="fcJoy"><div id="fcJoyRing"><div id="fcJoyKnob"></div></div></div>
  <div id="fcUp" class="fcBtn">↑</div>
  <div id="fcDown" class="fcBtn">↓</div>
  <button id="fcExit" class="tb">退出自由视角</button>
  <div id="crMine">挖</div>
  <div id="crPlace">放</div>
</div>

 
<div id="crUi" class="hidden"><div id="crHotbar"></div></div>
<div id="crTip" class="hidden">左键破坏 · 右键放置 · 中键取色 · 1-9 / 滚轮切换 · Esc 退出</div>


<script src="assets/blocks.js"></script>
<script src="assets/08-legacy.js"></script>
  <script src="assets/01-nbt.js"></script>
<script src="assets/02-projection.js"></script>
<script src="assets/03-blocks.js"></script>
<script src="assets/06-models.js"></script>
<script src="assets/07-names-zh.js"></script>
<script src="assets/04-renderer.js"></script>
<script src="assets/05-app.js"></script>
<script src="assets/09-freecam.js"></script>
<script src="assets/11-inventory.js"></script>
<script src="assets/12-player.js"></script>
<script src="assets/14-sfx.js"></script>
<script src="assets/13-save.js"></script>
<script src="assets/10-creative.js"></script>
<script src="assets/15-touch.js"></script>
<script src="assets/16-items-data.js"></script>
<script src="assets/colldata.js"></script>
<script src="assets/17-world-engine.js"></script>
<script src="assets/18-worldgen.js"></script>
<script src="assets/19-items.js"></script>
<script src="assets/font-data.js"></script>
<script src="assets/22-font.js"></script>
<script src="assets/20-inventory.js"></script>
<script src="assets/21-worldmode.js"></script>
<script src="assets/23-bg-effect.js"></script>
<script>
 
(function(){
  var ids=['sBlocks','sTypes','sRegions','sVerts'];
  setInterval(function(){ids.forEach(function(id){
    var a=document.getElementById(id),b=document.getElementById(id+'2');
    if(a&&b&&a.textContent!==b.textContent)b.textContent=a.textContent;
  });},400);
})();
</script>

<!-- ===== 拾木空间 · 进入欢迎弹窗 ===== -->
<div id="liteWelcome" class="lite-welcome-ov" role="dialog" aria-modal="true">
  <div class="lite-welcome-card">
    <div class="lite-welcome-head">
      <span class="lite-welcome-logo">L</span>
      <div>
        <div class="lite-welcome-title">欢迎来到投影预览</div>
        <div class="lite-welcome-sub">拾木空间 · Litematic 投影预览</div>
      </div>
    </div>
    <div class="lite-welcome-body">
      <p>此工具为个人开发者 <b>b站：aos310</b> 制作</p>
      <p>此预览为手写优化，效率为原预览的 <b>30 倍</b>，可渲染百万方块作品</p>
      <p>右上角（自由视角）可用（创造模式）游玩</p>
      <p>使用：想要真实请在侧栏开启 <b>光环境遮蔽</b></p>
      <p>若有 bug 可去 <a href="https://docs.qq.com/sheet/DWUFwaG1YZkR2ZFR0" target="_blank" rel="noopener">https://docs.qq.com/sheet/DWUFwaG1YZkR2ZFR0</a>（跳转 QQ 文档）反馈</p>
      <p>感谢使用</p>
    </div>
    <div class="lite-welcome-foot">
      <label class="lite-welcome-no"><input type="checkbox" id="liteWelcomeNo"> 下次不再显示</label>
      <button id="liteWelcomeOk" class="lite-welcome-ok" disabled>请等待 8 秒</button>
    </div>
  </div>
</div>
<style>
.lite-welcome-ov{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(6,10,22,.62);-webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px)}
.lite-welcome-card{width:min(560px,100%);max-height:90vh;overflow:auto;border-radius:18px;border:1px solid var(--stroke);background:var(--glass);-webkit-backdrop-filter:blur(15px) saturate(150%);backdrop-filter:blur(15px) saturate(150%);box-shadow:var(--shadow),inset 0 1px 0 rgba(255,255,255,.25);color:var(--text)}
.lite-welcome-head{display:flex;align-items:center;gap:12px;padding:20px 22px 12px;border-bottom:1px solid var(--line)}
.lite-welcome-logo{display:grid;place-items:center;width:44px;height:44px;border-radius:12px;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#fff;font-weight:800;font-size:22px;box-shadow:0 4px 14px rgba(79,124,255,.35)}
.lite-welcome-title{font-size:18px;font-weight:700;letter-spacing:.5px}
.lite-welcome-sub{font-size:11.5px;color:var(--sub);margin-top:2px}
.lite-welcome-body{padding:14px 22px 8px;font-size:13.5px;line-height:1.8}
.lite-welcome-body p{margin:6px 0}
.lite-welcome-body b{color:var(--accent)}
.lite-welcome-body a{color:var(--accent);word-break:break-all;text-decoration:none;border-bottom:1px dashed var(--accent)}
.lite-welcome-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 22px 20px}
.lite-welcome-no{font-size:12px;color:var(--sub);display:flex;align-items:center;gap:6px;cursor:pointer}
.lite-welcome-no input{accent-color:var(--accent);cursor:pointer}
.lite-welcome-ok{min-width:132px;padding:10px 18px;border:none;border-radius:10px;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#fff;font-size:13px;font-weight:700;cursor:pointer;transition:.18s;box-shadow:0 4px 14px rgba(79,124,255,.3)}
.lite-welcome-ok:hover:not(:disabled){filter:brightness(1.08);transform:translateY(-1px)}
.lite-welcome-ok:disabled{background:var(--glass2);color:var(--muted);cursor:not-allowed;box-shadow:none;border:1px solid var(--line)}
@media(max-width:520px){
  .lite-welcome-card{border-radius:14px}
  .lite-welcome-head,.lite-welcome-body,.lite-welcome-foot{padding-left:16px;padding-right:16px}
  .lite-welcome-body{font-size:12.5px}
  .lite-welcome-foot{flex-direction:column;align-items:stretch}
  .lite-welcome-ok{width:100%}
}
</style>
<script>
(function(){
  var KEY='lite_welcome_v1', state=null;
  try{ state=localStorage.getItem(KEY); }catch(e){}
  var ov=document.getElementById('liteWelcome');
  if(!ov) return;
  if(state==='hidden'){ ov.style.display='none'; return; }
  var btn=document.getElementById('liteWelcomeOk');
  var chk=document.getElementById('liteWelcomeNo');
  var first=(state===null||state==='');
  if(first){
    btn.disabled=true;
    var left=8, t=setInterval(function(){
      left--;
      if(left<=0){ clearInterval(t); btn.disabled=false; btn.textContent='确定，开始预览'; }
      else{ btn.textContent='请等待 '+left+' 秒'; }
    },1000);
  }else{
    btn.disabled=false; btn.textContent='确定，开始预览';
  }
  function close(){
    try{ localStorage.setItem(KEY, chk&&chk.checked ? 'hidden' : 'seen'); }catch(e){}
    ov.style.display='none';
  }
  btn.addEventListener('click', close);
})();
</script>
<!-- ===== 欢迎弹窗结束 ===== -->

</body>
</html>
<?php
 
