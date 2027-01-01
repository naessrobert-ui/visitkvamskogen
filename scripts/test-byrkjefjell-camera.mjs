import assert from 'node:assert/strict';
import React from 'react';
import {renderToString} from 'react-dom/server';
import {createServer} from 'vite';
const vite=await createServer({server:{middlewareMode:true},appType:'custom'});
try {
  const {loadWildlifeCameras} = await vite.ssrLoadModule('/src/lib/wildlifeCameras.js');
  const Webkamera = (await vite.ssrLoadModule('/src/components/Webkamera.jsx')).default;
  const markup = renderToString(React.createElement(Webkamera));
  assert.match(markup,/Utsikt mot Byrkjefjell/);
  assert.match(markup,/Utsikt mot Såta/);
  assert.doesNotMatch(markup,/VKUP|kamera-01/);
  const seen=[];
  const client={
    from(table){assert.equal(table,'wildlife_camera_images');return {
      select(){return this},eq(column,id){assert.equal(column,'camera_id');seen.push(id);this.id=id;return this},
      order(){return this},limit(n){assert.equal(n,12);return Promise.resolve({data:[
        {id:1,camera_id:this.id,image_path:this.id+'/verified.jpg',received_at:'2027-01-01T06:12:37Z'},
        {id:2,camera_id:'kamera-01',image_path:'kamera-01/private-setup.jpg',received_at:'2026-12-31T04:45:54Z'}
      ],error:null})}
    }},
    storage:{from(bucket){assert.equal(bucket,'wildlife-camera-images');return {getPublicUrl(path){return {data:{publicUrl:'https://example.invalid/'+path}}}}}}
  };
  const cameras=await loadWildlifeCameras(client);
  assert.deepEqual(seen,['modalen','byrkjefjell-cam000']);
  const fresh=cameras.find(c=>c.id==='byrkjefjell-cam000');
  assert.equal(fresh.images.length,1);
  assert.match(fresh.images[0].received,/07:12/);
  assert.equal(cameras.find(c=>c.id==='byrkjefjell').images.length,0);
  assert.equal(cameras.find(c=>c.id==='moddalen').images.length,0);
  assert(!JSON.stringify(cameras).includes('private-setup'));
  console.log('Webkamera SSR: nytt kort, egne kamerafiler, historikk og norsk mottakstid OK');
}finally{await vite.close()}
