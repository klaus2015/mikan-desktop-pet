/* Picks the art style before the rig loads.
 *   ?style=cute     Mikan (蜜柑), the tabby                (default)
 *   ?style=ragdoll  Shiratama (白玉), the ragdoll
 *   ?style=smooth   the rounder vector cat with big amber eyes
 *   ?style=pixel    the original chunky pixel cat
 *
 * ?breed=ragdoll is accepted as an alias for ?style=ragdoll, so both spellings
 * people reach for work.
 */
(function () {
  const params = new URLSearchParams(location.search);
  let style = params.get('style') || 'cute';
  if (!params.get('style') && params.get('breed') === 'ragdoll') style = 'ragdoll';
  const table = {
    pixel: window.MikanArtPixel,
    smooth: window.MikanArtSmooth,
    cute: window.MikanArtCute,
    ragdoll: window.MikanArtRagdoll,
  };
  window.MikanArt = table[style] || window.MikanArtCute;

  const pixel = window.MikanArt.PIXEL === true;
  const svg = document.getElementById('pet');
  svg.setAttribute('shape-rendering', pixel ? 'crispEdges' : 'geometricPrecision');
  document.body.classList.toggle('pixel', pixel);
})();
