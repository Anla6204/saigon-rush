// Rebuild the game mesh from the original Tripo GLB, keeping the texture UVs intact.
// node tools/prepare_vendor.mjs source.glb [path-to-ffmpeg]
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
await MeshoptDecoder.ready;
const source = readFileSync(process.argv[2]);
const end = 20 + source.readUInt32LE(12);
const gltf = JSON.parse(source.toString('utf8', 20, end));
const bin = source.subarray(end + 8);
const data = gltf.bufferViews.map(view => {
  const ext = view.extensions?.EXT_meshopt_compression;
  if (!ext) return bin.subarray(view.byteOffset, view.byteOffset + view.byteLength);
  const bytes = Buffer.alloc(view.byteLength);
  MeshoptDecoder.decodeGltfBuffer(bytes, ext.count, ext.byteStride,
    bin.subarray(ext.byteOffset, ext.byteOffset + ext.byteLength), ext.mode, ext.filter);
  return bytes;
});
const positions = new Float32Array(data[1].buffer, data[1].byteOffset, data[1].length/4);
const normals = new Int8Array(data[2].buffer, data[2].byteOffset, data[2].length);

// The source faces +X. Bend through the neck only. Hair, chin strap and hat
// above it move as one piece, so their contact cannot drift at different camera pitches.
const bounds = gltf.accessors[0];
bounds.min = [Infinity, Infinity, Infinity];
bounds.max = [-Infinity, -Infinity, -Infinity];
for (let i=0; i<bounds.count; ++i) {
  const p=i*3, n=i*4;
  const y=positions[p+1];
  const t=Math.min(1,Math.max(0,(y-.155)/.072));
  const angle=.55*t*t*(3-2*t);
  const c=Math.cos(angle), s=Math.sin(angle);
  const x=positions[p]+.033, dy=y-.183;
  positions[p]=c*x-s*dy-.033;
  positions[p+1]=s*x+c*dy+.183;
  const nx=normals[n], ny=normals[n+1];
  normals[n]=Math.round(c*nx-s*ny);
  normals[n+1]=Math.round(s*nx+c*ny);
  for(let k=0;k<3;k++){
    bounds.min[k]=Math.min(bounds.min[k], positions[p+k]);
    bounds.max[k]=Math.max(bounds.max[k], positions[p+k]);
  }
}
data[0]=execFileSync(process.argv[3] || 'ffmpeg',
  ['-loglevel','error','-i','pipe:0','-vf','scale=512:512:flags=lanczos','-q:v','3','-c:v','mjpeg','-f','image2pipe','pipe:1'],
  {input:data[0]});
const pad=(n)=>(4-n%4)%4;
let size=0;
const chunks=[];
for(const [i,view] of gltf.bufferViews.entries()){
  delete view.extensions;
  view.buffer=0;
  view.byteOffset=size;
  view.byteLength=data[i].length;
  const padding=pad(view.byteLength);
  chunks.push(data[i],Buffer.alloc(padding));
  size+=view.byteLength+padding;
}
gltf.buffers=[{byteLength:size}];
gltf.extensionsUsed=['KHR_mesh_quantization'];
gltf.extensionsRequired=['KHR_mesh_quantization'];
const json=Buffer.from(JSON.stringify(gltf));
const len=json.length+pad(json.length);
const header=Buffer.alloc(20);
header.write('glTF');
header.writeUInt32LE(2,4);
header.writeUInt32LE(28+len+size,8);
header.writeUInt32LE(len,12);
header.write('JSON',16);
const binary=Buffer.alloc(8);
binary.writeUInt32LE(size,0);
binary.write('BIN',4);
writeFileSync('public/assets/models/ben-thanh.glb',Buffer.concat([header,json,Buffer.alloc(len-json.length,32),binary,...chunks]));
