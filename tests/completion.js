const assert = require('node:assert/strict');
const {install,buildText,candidates,planInsert} = require('../Sources/completion.js');
const questions = require('../Sources/questions.json');
const suggest = (prefix,i=1,body='') => candidates(prefix,questions[i-1].signature,body);
const want = (prefix,i,word,source)=>assert(suggest(prefix,i,source).some(x=>x.label===word),word);
want('in',1,'input');
want('na',3,'name');
want('com',3,'completion');
want('left',8,'leftURL');
want('sl',2,'SlowSquare');
want('res',4,'response',questions[3].starter);
want('va',2,'value','NSInteger value = SlowSquare(n);');
want('di',1,'dispatch_async');
want('ur',4,'url');
for(const prefix of ['ns','NS','Ns','nS']) {
  const items=suggest(prefix);
  assert.deepEqual(items.slice(0,3).map(x=>x.label),['NSString','NSArray','NSDictionary']);
  assert(items.every(x=>x.snippet===x.label));
  assert(items.some(x=>x.label==='NSLog'));
}
for(const prefix of ['nsl','NSL','NsL']) {
  const logs=suggest(prefix).filter(x=>x.label==='NSLog');
  assert.deepEqual(logs.map(x=>buildText(x,'','').text),['NSLog(@"");','NSLog']);
}
assert.equal(suggest('nsst')[0].label,'NSString');
assert.equal(suggest('nsurl')[0].label,'NSURLSession');
assert.equal(suggest('nsec')[0].label,'NSEC_PER_SEC');
assert.equal(suggest('dis')[0].detail,'异步提交到主队列');
assert.equal(suggest('dis')[1].detail,'异步提交到全局队列');
assert.equal(suggest('hidden',1,'// NSString *hidden = nil;').length,0);
assert.equal(suggest('hidden',1,'NSLog(@"int hidden;");').length,0);
assert.equal(buildText(suggest('NSL')[0],'','();').text,'NSLog');
assert.equal(buildText(suggest('NSL')[0],'',';').text,'NSLog(@"")');
const log=buildText(suggest('NSL')[0],'','');
assert.equal(log.text.slice(0,log.offset),'NSLog(@"');
const block=buildText(suggest('dis')[0],'    ','');
assert.equal(block.text,'dispatch_async(dispatch_get_main_queue(), ^{\n        \n    });');
assert.equal(block.text.slice(block.offset),'\n    });');
// Use | as a caret marker. The entire original right side must survive.
function complete(marked,expected) {
  const [left,right]=marked.split('|');
  const prefix=left.match(/\w+$/)[0];
  const before=left.slice(0,-prefix.length);
  const edit=planInsert(suggest(prefix)[0],before.match(/^\s*/)[0],prefix,right);
  const output=before+edit.text+right;
  assert.ok(output.endsWith(right));
  const pos=before.length+edit.offset;
  assert.equal(output.slice(0,pos)+'|'+output.slice(pos),expected);
}
complete('nsin| m = square();','NSInteger| m = square();');
complete('nsin|m = square();','NSInteger |m = square();');
complete('nsin|square();','NSInteger |square();');
complete('    nsint|SlowSquare(n); // keep','    NSInteger |SlowSquare(n); // keep');
complete('NSInt|eger m = square();','NSInteger| m = square();');
complete('NSInt|egerCount = 0;','NSInteger |egerCount = 0;');
complete('nsin|变量 = 1;','NSInteger |变量 = 1;');
complete('nsst| *value = @"x";','NSString| *value = @"x";');
complete('nsin|\tm = 5;','NSInteger|\tm = 5;');
complete('nsl|(@"hello");','NSLog|(@"hello");');
complete('nsl|og(@"hello");','NSLog|(@"hello");');
complete('dispatch_get_main_q|ueue();','dispatch_get_main_queue|();');
// Check the actual range passed to CodeMirror, including a stale completion.
function accept(marked, move=0) {
  let line=marked.replace('|',''), ch=marked.indexOf('|');
  let candidate;
  const button={addEventListener(){}};
  const cm={
    getInputField:()=>button, on(){}, addKeyMap(){}, focus(){},
    somethingSelected:()=>false, getTokenTypeAt:()=>'', getLine:()=>line,
    getCursor:()=>({line:0,ch}), getRange:(a,b)=>line.slice(a.ch,b.ch),
    indexFromPos:p=>p.ch, posFromIndex:i=>({line:0,ch:i}),
    setCursor:p=>{ch=p.ch},
    replaceRange(text,a,b) {
      assert.equal(b.ch,ch,'must not consume any text beyond the caret');
      line=line.slice(0,a.ch)+text+line.slice(b.ch);
    },
    showHint(options){candidate=options.hint(cm).list[0]}
  };
  install(cm,()=>questions[1].signature,button);
  button.onclick();
  ch+=move;
  candidate.hint(cm);
  return line;
}
assert.equal(accept('nsin|m = square();'),'NSInteger m = square();');
assert.equal(accept('    nsin|SlowSquare(n);'),'    NSInteger SlowSquare(n);');
assert.equal(accept('nsin| m = square();'),'NSInteger m = square();');
assert.equal(accept('NSInt|eger m = square();'),'NSInteger m = square();');
assert.equal(accept('nsin|m = square();',1),'nsinm = square();');
console.log('Completion checks passed');
