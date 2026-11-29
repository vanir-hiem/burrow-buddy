// Slowly spinning 3D Adventurer for the Home card. Bundled with esbuild into src/panel/vendor/char3d.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
window.mountCharacter = function mountCharacter(el, url, opts = {}) {
  const w = () => el.clientWidth || 160, h = () => el.clientHeight || 200;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(w(), h()); renderer.outputColorSpace = THREE.SRGBColorSpace;
  el.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, w() / h(), 0.01, 100);
  scene.add(new THREE.HemisphereLight(0xfff1dd, 0x2a1a10, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(2, 3, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(opts.aura || 0xe0a35a, 2.2); rim.position.set(-3, 2, -3); scene.add(rim);
  const pivot = new THREE.Group(); scene.add(pivot);
  let stop = false, last = performance.now();
  const onLoad = (g) => {
    const m = g.scene; pivot.add(m);
    const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    m.position.sub(c); // centre on the pivot
    const tall = Math.max(size.y, size.x, size.z);
    cam.position.set(0, size.y * 0.05, tall * 2.3); cam.lookAt(0, 0, 0);
    el.classList.add('loaded');
  };
  const onErr = (e) => { el.classList.add('failed'); console.warn('character load failed', e?.message || e); };
  const loader = new GLTFLoader();
  if (typeof url === 'string') loader.load(url, onLoad, undefined, onErr);
  else { const buf = url instanceof ArrayBuffer ? url : url.buffer.slice(url.byteOffset, url.byteOffset + url.byteLength); loader.parse(buf, '', onLoad, onErr); }
  const ro = new ResizeObserver(() => { renderer.setSize(w(), h()); cam.aspect = w() / h(); cam.updateProjectionMatrix(); }); ro.observe(el);
  const speed = opts.speed ?? 0.35; // radians per second, a slow turntable
  (function frame(now) {
    if (stop) return; requestAnimationFrame(frame);
    if (document.hidden || !el.offsetParent) { last = now; return; }
    pivot.rotation.y += speed * Math.min(0.1, (now - last) / 1000); last = now;
    renderer.render(scene, cam);
  })(last);
  return () => { stop = true; ro.disconnect(); renderer.dispose(); el.innerHTML = ''; };
};
