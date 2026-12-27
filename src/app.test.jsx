import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,it,expect} from 'vitest';
import {App} from './main';
describe('initial coach controls',()=>{
 it('opens without preselecting or displaying an exercise demo',()=>{
   const html=renderToStaticMarkup(<App/>);
   expect(html).toContain('No exercise selected');
   expect(html).toContain('Choose an exercise or enable Auto-detect');
   expect(html).not.toContain('exercise active');
   expect(html).not.toContain('Movement demonstration');
   expect(html).toContain('aria-label="Open navigation menu"');
   expect(html).toContain('aria-expanded="false"');
   expect(html).toContain('aria-pressed="false"');
   expect(html).toContain('camera-stage camera-inactive');
 });
});
