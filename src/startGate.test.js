import {describe,it,expect} from 'vitest';
import {createStartGate,advanceStartGate} from './startGate';
describe('hands-free countdown',()=>{
 it('starts at ten seconds and does not activate early',()=>{
  let gate=createStartGate(1000);
  expect(advanceStartGate(gate,1000,false).seconds).toBe(10);
  for(let t=1000;t<11000;t+=200){const result=advanceStartGate(gate,t,true);gate=result.gate;expect(result.start).toBe(false);}
  expect(advanceStartGate(gate,11000,true).start).toBe(true);
 });
 it('waits beyond the deadline until a body is steadily visible',()=>{
  let gate=createStartGate(0);
  let r=advanceStartGate(gate,10000,false);expect(r.start).toBe(false);expect(r.seconds).toBe(0);
  r=advanceStartGate(r.gate,10100,true);expect(r.start).toBe(false);
  r=advanceStartGate(r.gate,10300,true);expect(r.start).toBe(false);
  r=advanceStartGate(r.gate,10500,true);expect(r.start).toBe(true);
 });
 it('does not start after brief visibility followed by pose loss',()=>{
  let r=advanceStartGate(createStartGate(0),10000,true);
  r=advanceStartGate(r.gate,10200,false);expect(r.start).toBe(false);
  r=advanceStartGate(r.gate,10600,true);expect(r.start).toBe(false);
  expect(advanceStartGate(r.gate,11000,true).start).toBe(true);
 });
 it('rejects stale pose after a tracking interruption',()=>{
  let r=advanceStartGate(createStartGate(0),9000,true);
  r=advanceStartGate(r.gate,10000,true);expect(r.start).toBe(false);
  expect(advanceStartGate(r.gate,10400,true).start).toBe(true);
 });
});
