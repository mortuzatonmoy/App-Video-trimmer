import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeCuts,keepSegments,totalDuration,formatTime} from '../src/cuts.js';
test('start, middle and end removal preserves chronological remaining footage',()=>{
  const kept=keepSegments([[0,2],[4,6],[9,10]],10);
  assert.deepEqual(kept,[[2,4],[6,9]]);
  assert.equal(totalDuration(kept),5);
});
test('overlaps, adjacent cuts, unsorted ranges and invalid bounds',()=>{
  assert.deepEqual(normalizeCuts([[8,20],[3,5],[1,4],[5,6],[-2,0],[NaN,4]],10),[[1,6],[8,10]]);
});
test('whole-video and no-cut boundaries',()=>{
  assert.deepEqual(keepSegments([],10),[[0,10]]);
  assert.deepEqual(keepSegments([[0,10]],10),[]);
  assert.deepEqual(keepSegments([[10,10],[7,6]],10),[[0,10]]);
});
test('time display carries rounded seconds correctly',()=>assert.equal(formatTime(59.99),'01:00.0'));
