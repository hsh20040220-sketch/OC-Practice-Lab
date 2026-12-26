const assert = require('node:assert/strict');
const {buildText,candidates} = require('../Sources/completion.js');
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
console.log('Completion checks passed');
