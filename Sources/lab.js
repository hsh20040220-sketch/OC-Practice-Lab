'use strict';
const $=id=>document.getElementById(id);
const paths={
 logo:'M8 5 2 12 8 19 M16 5 22 12 16 19 M14 4 10 20',
 code:'M7 6 1 12 7 18 M17 6 23 12 17 18 M14 3 10 21',
 list:'M3 5h2 M3 12h2 M3 19h2 M9 5h12 M9 12h12 M9 19h12',left:'M15 5 8 12 15 19',right:'M9 5 16 12 9 19',down:'M6 9 12 15 18 9',
 flask:'M8 3h8 M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3 M8 14h8',
 play:'M6 4 20 12 6 20Z',check:'M4 12 10 18 21 6',
 page:'M5 2h10l4 4v16H5Z M14 3v5h5 M9 12h6 M9 16h6',book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5Q17 3 12 6v15',
 bulb:'M9 18v-2a7 7 0 1 1 6 0v2Z M10 21h4',
 reset:'M4 4v6h6 M4 10a8 8 0 1 1 1 7',terminal:'M3 5 10 12 3 19 M12 19h9',
 pulse:'M2 12h4l4-9 4 18 4-9h4',cross:'M5 5 19 19 M5 19 19 5'
};
const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(n=>n.innerHTML=icon(n.dataset.icon));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const rich=s=>esc(s).split(String.fromCharCode(96)).map((p,i)=>i%2?'<code>'+p+'</code>':p).join('');
const post=o=>window.webkit.messageHandlers.lab.postMessage(o);
let questions=[],state={},q,selected=0,custom='',tab='problem',trace=false,busy=false,globalCheck=false,result=null,loading=false,badLine=null;
let runVersion='',runInput='',runCase=0;
const cm=CodeMirror($('editor'),{value:'',mode:'text/x-objectivec',lineNumbers:true,lineWrapping:true,indentUnit:4,tabSize:4,smartIndent:true,indentWithTabs:false,autoCloseBrackets:true,matchBrackets:true,autocorrect:false,autocapitalize:false,spellcheck:false,extraKeys:{
    'Tab':cm=>cm.somethingSelected()?cm.indentSelection('add'):cm.replaceSelection('    '),
    'Shift-Tab':cm=>cm.indentSelection('subtract'),'Cmd-/':'toggleComment',
    'Cmd-Enter':()=>execute(false),'Shift-Cmd-Enter':()=>execute(true)
}});
ObjectiveCHints.install(cm,()=>q?.signature || '', $('complete'));
function save(){post({op:'save',state});$('saved').textContent='本机已保存'}
function clearErr(){if(badLine!==null)cm.removeLineClass(badLine,'background','badline');badLine=null}
cm.on('change',()=>{
 if(loading||!q)return;
 state.drafts[q.id]=cm.getValue();save();clearErr();
 if(result&&!busy){result=null;renderInspector()}
});
const num=n=>String(n).padStart(2,'0');
function updateProgress(){
 const total=questions.slice(0,8).filter(x=>state.solved[x.id]).length;
 $('progressText').textContent='已通过 '+total+' / 8';
 $('total').textContent=$('progressText').textContent;
 $('track').innerHTML=questions.slice(0,8).map(x=>'<i class="'+(state.solved[x.id]?'done':'')+'"></i>').join('');
}
function choose(id){
 if(busy || !questions[id-1])return;
 cm.closeHint();$('catalog').close();q=questions[id-1];state.id=id;
 if(id!==9)state.last=id;
 selected=0;custom=state.inputs[id]??q.cases[0].input;selected=Math.max(0,q.cases.findIndex(c=>c.input===custom));tab='problem';trace=false;result=null;clearErr();
 loading=true;cm.setValue(state.drafts[id]??q.starter);cm.clearHistory();loading=false;
 $('position').textContent=id===9?'实验区':num(id)+' / 08';
 $('signature').textContent=q.signature+' {';
 $('prev').disabled=id===1||id===9;$('next').disabled=id>=8;
 $('submit').hidden=id===9;$('free').querySelector('span').textContent=id===9?'返回题目':'自由实验';
 $('goNext').innerHTML=(id===9?'返回题目':id===8?'自由实验':'下一题')+icon('right');
 document.querySelector('[data-tab="answer"]').hidden=id===9;
 renderStory();updateProgress();renderInspector();save();
 requestAnimationFrame(()=>{cm.refresh();cm.scrollTo(0,0)});
}
function renderStory(){
 const story=$('story');
 document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));
 const example=q.cases[0];
 let h='<div class="eyebrow"><span>'+esc(q.section)+'</span>'+(q.id<9?'<b>NO. '+num(q.id)+'</b>':'')+(state.solved[q.id]?'已通过':'')+'</div>';
 if(tab==='problem'){
  h+='<h1>'+esc(q.title)+'</h1><p>'+rich(q.goal)+'</p><h3>已提供</h3><p>'+rich(q.provided)+'</p>';
  if(q.caller)h+='<h3>调用者的代码</h3><pre>'+esc(q.caller)+'</pre>';
  if(q.id!==9){
   h+='<h3>示例</h3><div class="example"><div class="label">'+(q.custom?'输入':'接口响应')+'</div><div class="data">'+esc(example.body||example.input)+'</div><div class="label">预期输出</div><div class="data">'+esc(example.expected.join('\n'))+'</div></div>';
  }
  h+=q.hints.map((hint,i)=>'<details class="hint"><summary>'+icon('bulb')+'提示 '+(i+1)+icon('down')+'</summary><p>'+rich(hint)+'</p></details>').join('');
  if(q.id<9)h+='<details><summary>'+icon('check')+'怎样算通过？'+icon('down')+'</summary><p>点击“运行”检查当前输入。点击“提交评测”检查全部 '+q.cases.length+' 组用例。检查 NSLog 的内容、顺序和题目要求的线程或回调行为。每个用例有独立的运行时限。</p></details>';
 } else if(tab==='concept'){
  h+='<h1>'+esc(q.lesson[0])+'</h1>'+q.lesson.slice(1).map((s,i)=>'<div class="step"><b>'+(i+1)+'</b>'+rich(s)+'</div>').join('');
  if(q.id>=4&&q.id<=8)h+='<div class="box">创建任务 → 调用 resume → 继续原来的工作<br>收到数据或错误 → 执行回调 → 按需回到主线程</div>';
  else h+='<div class="box">运行后点“执行过程”，观察当前方法何时返回。即使几行都显示 0 ms，也可以按记录顺序阅读。</div>';
  h+='<h3>代码补全</h3><p>输入 <code>ns</code> 查看常用类型，输入 <code>nsl</code> 选择日志模板或仅函数名，输入 <code>dis</code> 查看 GCD 写法。按 ↑ ↓ 选择，用 Tab 或回车插入，按 Esc 收起。点击「补全」或按 ⌥ / 也可以打开候选列表。注释和字符串里不弹出。</p>';
  h+='<h3>编辑器快捷键</h3><p>⌘ ↵　运行当前输入<br>⌘ ⇧ ↵　提交全部用例<br>⌘ /　切换行注释<br>⌘ Z　撤销修改</p>';
  h+='<p class="subtle">本机 Clang · Foundation · GCD · 无 UIKit<br>输入的代码会在这台 Mac 上执行，只运行你理解的内容。</p>';
 }else{
  h+='<h1>参考解法</h1><p>你的草稿会保留。可以选中下面的代码复制，也可以先比较关键的几行。</p><pre>'+esc(q.solution)+'</pre><p>'+rich(q.lesson[q.lesson.length-1])+'</p>';
 }
 story.innerHTML=h;story.scrollTop=0;
}
function showCatalog(){
 if(!q||busy)return;
 let prev='';
 $('items').innerHTML=questions.map(x=>{
   const group=prev===x.section?'':'<span class="label">'+esc(x.section)+'</span>';prev=x.section;
   return group+'<button data-id="'+x.id+'" class="'+(q.id===x.id?'current':'')+'"><span class="num">'+(x.id===9?'∞':num(x.id))+'</span>'+esc(x.title)+(state.solved[x.id]?icon('check'):'')+'</button>';
 }).join('');
 $('items').querySelectorAll('button').forEach(b=>b.onclick=()=>choose(Number(b.dataset.id)));
 $('catalog').showModal();
}
function expected(){
 if(!q.custom)return q.cases[selected].expected;
 const v=custom.trim();
 if(q.id===1)return ['A','C',v];
 if(q.id===2)return v&&Number.isInteger(Number(v))&&Math.abs(Number(v))<=1e6?['继续',String(Number(v)**2)]:['请填写整数'];
 if(q.id===3)return ['已返回','你好，'+v];
 return [];
}
function buttons(){
 $('run').disabled=busy;$('submit').disabled=busy;$('list').disabled=busy;$('reset').disabled=busy;$('goNext').disabled=busy;
 $('prev').disabled=busy||q.id===1||q.id===9;$('next').disabled=busy||q.id>=8;
 $('free').disabled=busy;
}
function status(s,kind=''){$('status').textContent=s;$('status').className=kind}
function rowResult(idx){
 if(!result?.results)return;
 if(globalCheck)return result.results[idx];
 return idx===runCase && (!q.custom||custom===runInput)?result.results[0]:undefined;
}
function getCases(){
 if(q.id===9)return '';
 return '<div class="row">'+q.cases.map((c,i)=>{
    const r=rowResult(i);
    return '<button class="choice '+((q.custom?custom===c.input:i===selected)?'current ':'')+(r&&!r.ok?'failed':'')+'" data-case="'+i+'" '+(busy?'disabled':'')+'>'+(r?(r.ok?'✓ ':'× '):'')+esc(c.label)+'</button>';
 }).join('')+'</div>';
}
const names={received:'收到请求',responded:'发送响应',start:'进入方法',returned:'方法返回',log:'NSLog',square:'计算开始',calculated:'计算结束',callback:'调用回调',invalid:'参数异常'};
function renderInspector(){
 if(!q)return;
 buttons();
 const panel=$('inspector');panel.classList.toggle('tracing',trace);
 $('trace').classList.toggle('active',trace);$('console').classList.toggle('active',!trace);
 if(busy)status(globalCheck?'正在评测…':'正在运行…');
 else if(result?.results){
    const rs=result.results, passed=rs.filter(r=>r.ok).length;
    const msg=globalCheck?passed+' / '+rs.length+' 通过':rs[0].ok?(q.id===9?'运行完成':'当前用例通过'):(q.id===9?'运行异常':'当前用例未通过');
    status(msg,passed===rs.length?'good':'bad');
 } else if(result?.compileError||result?.error)status(result.compileError?'编译未通过':'运行出错','bad');
 else status('等待运行');
 let html=getCases();
 const r=rowResult(selected);
 if(result?.compileError||result?.error){
   const err=result.compileError||result.error;
   let why='检查第一条错误提示。answer.m 后的数字对应编辑区的行号和列号。';
   if(err.includes("expected ';'"))why='这里可能少了英文分号 ;，也要看上一行有没有写完整。';
   else if(err.includes('undeclared identifier'))why='变量或函数还没有声明。检查大小写和拼写。';
   else if(err.includes('expected')&&err.includes('}'))why='检查括号是否成对，Block 末尾通常是 });';
   html+='<div class="notice">'+esc(result.compileError?why:err)+'</div>'+(result.compileError?'<pre>'+esc(err)+'</pre>':'');
 }else{
   if(q.custom&&!trace)html+='<label class="field"><span class="label">输入</span><input id="custom" spellcheck="false" maxlength="120" '+(busy?'disabled':'')+' value="'+esc(custom)+'"></label>';
   if(!q.custom&&!trace)html+='<div class="field"><span class="label">接口响应</span><span class="server">'+esc(q.cases[selected].body)+'</span></div>';
   if(r?.problem)html+='<div class="notice">'+esc(r.problem)+'</div>';
   if(trace){
    if(!r)html+='<p class="subtle">'+(busy?'正在收集线程与回调记录…':'运行当前输入后，可以看到每一步发生的时间和线程。')+'</p>';
    else {
      html+='<div class="event eventhead label"><span>时间</span><span>线程</span><span>事件</span><span>内容</span></div>';
      const worker=[];
      html+=r.events.filter(e=>e.kind!=='start').map(e=>{
        if(e.thread!==-1&&!e.main&&!worker.includes(e.thread))worker.push(e.thread);
        return '<div class="event '+(e.kind==='log'?'':'note')+'"><span class="ms">'+esc(e.ms)+' ms</span><b class="'+(e.main?'thread':'worker')+'">'+(e.thread===-1?'本机服务':e.main?'主线程':'后台 '+(worker.indexOf(e.thread)+1))+'</b><span>'+esc(names[e.kind]||e.kind)+'</span><span class="value">'+(['start','returned'].includes(e.kind)?'':esc(e.value))+'</span></div>';
      }).join('');
      if(r.requests&&r.events.some(e=>e.kind==='received')&&!r.events.some(e=>e.kind==='responded'))html+='<p class="subtle">程序结束前，本机接口还未发送响应。</p>';
    }
   } else {
    const lines=r?r.events.filter(e=>e.kind==='log').map(e=>e.value):[];
    const exp=r?r.expected:expected();
    html+='<div class="'+(q.id===9?'':'compare')+'">';
    if(q.id!==9)html+='<div><div class="label">预期输出</div><div id="expected" class="output">'+esc(exp.join('\n'))+'</div></div>';
    html+='<div><div class="label">实际输出</div><div class="output '+(r?(r.ok?'ok':'mismatch'):'ghost')+'">'+(r?esc(lines.length?lines.join('\n'):'暂无日志'):(busy?'正在编译和运行…':'点击「运行」查看日志'))+'</div></div></div>';
   }
   if(result?.warning)html+='<details><summary>编译器提示 '+icon('down')+'</summary><pre>'+esc(result.warning)+'</pre></details>';
 }
 panel.innerHTML=html;
 panel.querySelectorAll('[data-case]').forEach(btn=>btn.onclick=()=>{
    selected=Number(btn.dataset.case);custom=q.cases[selected].input;
    if(q.custom){state.inputs[q.id]=custom;save()}
    if(result&&!globalCheck&&selected!==runCase)result=null;
    renderInspector();
 });
 const input=$('custom');
 if(input)input.oninput=()=>{
    const pos=input.selectionStart;
    custom=input.value;state.inputs[q.id]=custom;save();
    selected=Math.max(0,q.cases.findIndex(c=>c.input===custom));
    if(result){result=null;renderInspector();$('custom').focus();$('custom').setSelectionRange(pos,pos);return}
    if($('expected'))$('expected').textContent=expected().join('\n');
    panel.querySelectorAll('[data-case]').forEach(b=>b.classList.toggle('current',q.cases[Number(b.dataset.case)].input===custom));
 };
}
function execute(all){
 if(busy||!q)return;
 cm.closeHint();clearErr();globalCheck=all&&q.id!==9;result=null;busy=true;
 runCase=selected;runInput=custom;runVersion=cm.getValue();
 if(globalCheck && q.custom){selected=0;custom=q.cases[0].input}
 renderInspector();$('inspector').scrollTop=0;
 post({op:'run',id:q.id,case:runCase,input:runInput,code:runVersion,all:globalCheck});
}
window.receive=msg=>{
 if(msg.op==='ready'){
   questions=msg.questions;state={id:1,drafts:{},solved:{},inputs:{},font:15,last:1,...msg.state};
   document.documentElement.style.setProperty('--font',state.font+'px');choose(state.id);
 } else if(msg.op==='finished'){
   busy=false;result=msg.payload;
   if(runVersion!==cm.getValue()){result=null;renderInspector();status('代码已修改，请重新运行');return}
   if(result.compileError){
     const m=result.compileError.match(/answer[.]m:(\d+):/);
     if(m){badLine=Number(m[1])-1;cm.addLineClass(badLine,'background','badline');cm.scrollIntoView({line:badLine,ch:0},35)}
   }
   if(globalCheck&&result.results){
     const first=result.results.findIndex(r=>!r.ok);
     if(first<0){state.solved[q.id]=true;save();updateProgress();if(tab==='problem')renderStory()}
     selected=Math.max(0,first);custom=q.cases[selected].input;
   }
   renderInspector();$('inspector').scrollTop=0;
 }
};
$('list').onclick=showCatalog;$('close').onclick=()=>$('catalog').close();
$('prev').onclick=()=>choose(q.id-1);$('next').onclick=()=>choose(q.id+1);
$('goNext').onclick=()=>choose(q.id===9?state.last:q.id+1);
$('free').onclick=()=>choose(q.id===9?state.last:9);
$('console').onclick=()=>{trace=false;renderInspector()};
$('trace').onclick=()=>{trace=true;renderInspector()};
$('run').onclick=()=>execute(false);$('submit').onclick=()=>execute(true);
$('reset').onclick=()=>{
 cm.replaceRange(q.starter,{line:0,ch:0},{line:cm.lastLine(),ch:cm.getLine(cm.lastLine()).length},'reset');
 cm.focus();cm.setCursor({line:0,ch:0});$('saved').textContent='已还原 · ⌘Z 撤销';
};
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{tab=b.dataset.tab;renderStory()};
function resizeFont(d){state.font=Math.max(12,Math.min(23,state.font+d));document.documentElement.style.setProperty('--font',state.font+'px');cm.refresh();save()}
$('smaller').onclick=()=>resizeFont(-1);$('larger').onclick=()=>resizeFont(1);
for(const id of ['vertical','horizontal']){
 const node=$(id);
 node.onpointerdown=e=>{
   e.preventDefault();node.setPointerCapture(e.pointerId);
   node.onpointermove=m=>{
     const h=id==='horizontal',r=(h?$('workspace'):document.querySelector('main')).getBoundingClientRect();
     const ratio=h?(r.bottom-m.clientY)/r.height:(m.clientX-18)/(r.width-24);
     const limited=h?Math.min(.65,Math.max(.22,ratio)):Math.min(.56,(r.width-520)/(r.width-24),Math.max(.24,ratio));
     document.documentElement.style.setProperty(h?'--bottom':'--left',100*limited+'%');
   };
 };
 node.onlostpointercapture=()=>node.onpointermove=null;
}
new ResizeObserver(()=>cm.refresh()).observe($('editor'));
document.addEventListener('keydown',e=>{if(e.metaKey&&e.key==='Enter'&&!e.defaultPrevented&&!$('catalog').open){e.preventDefault();execute(e.shiftKey)}});
post({op:'boot'});
