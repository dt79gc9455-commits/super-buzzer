/* Un trait autour des choses, pour les reconnaître sans leurs couleurs : trait sombre = danger, trait blanc = à ramasser, aucun trait = décor et sol. */
'use strict';
const Contour = (() => {
  const encre = {}, matiere = (color, w) => encre[color + w] = encre[color + w] || (() => { const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${w.toFixed(3)};`).replace('#include <project_vertex>', '#include <project_vertex>\nvec4 loin = projectionMatrix * vec4(mvPosition.xy, mvPosition.z - .8, 1.); gl_Position.z = loin.z / loin.w * gl_Position.w;'); }; // le trait passe derrière : il ne borde que la silhouette
    m.customProgramCacheKey = () => 'contour' + w; return m; })();
  const DANGER = '#1d1026', BON = '#ffffff', autour = (mesh, color, w) => { const o = new THREE.Mesh(mesh.geometry, matiere(color, w)); mesh.add(o); return mesh; };
  return { matiere, DANGER, BON, danger: (mesh, w = .035) => autour(mesh, DANGER, w), bon: (mesh, w = .045) => autour(mesh, BON, w) };
})();
