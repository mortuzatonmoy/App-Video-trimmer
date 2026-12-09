import test from 'node:test';
import assert from 'node:assert/strict';
import {splitAt,rippleDelete,locateTime,sequenceDuration,exportSegments} from '../src/timeline.js';
const original=[{id:'a',start:0,end:10}];
test('split twice and ripple delete the middle clip',()=>{
  let clips=splitAt(original,3,'b');clips=splitAt(clips,5,'c');const result=rippleDelete(clips,'b');
  assert.deepEqual(exportSegments(result.clips),[[0,3],[5,10]]);assert.equal(sequenceDuration(result.clips),8);
  assert.equal(result.position,3);assert.equal(locateTime(result.clips,3).sourceTime,5);assert.equal(original[0].end,10);
});
test('split after deletion maps edited time back to source time',()=>{
  const clips=[{id:'a',start:2,end:4},{id:'b',start:7,end:10}],next=splitAt(clips,3,'c');
  assert.deepEqual(next,[{id:'a',start:2,end:4},{id:'b',start:7,end:8},{id:'c',start:8,end:10}]);assert.equal(locateTime(next,5).sourceTime,10);
});
test('edge splits and deleting the final clip are rejected',()=>{
  for(const t of [-1,0,.01,9.99,10,100])assert.equal(splitAt(original,t,'b'),null);
  assert.equal(rippleDelete(original,'a'),null);assert.equal(rippleDelete(original,'missing'),null);
});
test('splits alone do not introduce unnecessary export segments',()=>assert.deepEqual(exportSegments(splitAt(splitAt(original,3,'b'),7,'c')),[[0,10]]));
test('deleting first and last clips closes both ends',()=>{
  let clips=splitAt(splitAt(original,2,'b'),8,'c');clips=rippleDelete(clips,'a').clips;const result=rippleDelete(clips,'c');
  assert.equal(result.position,6);assert.deepEqual(exportSegments(result.clips),[[2,8]]);assert.equal(locateTime(result.clips,0).sourceTime,2);
});
