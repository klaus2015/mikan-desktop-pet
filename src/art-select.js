/* Picks the art style before the rig loads.
 *   ?style=cute    chibi proportions, tiny bean eyes   (default)
 *   ?style=smooth  the rounder vector cat with big amber eyes
 *   ?style=pixel   the original chunky pixel cat
 */
(function () {
  const params = new URLSearchParams(location.search);
  const style = params.get('style') || 'cute';
  const table = {
    pixel: window.MikanArtPixel,
    smooth: window.MikanArtSmooth,
    cute: window.MikanArtCute,
  };
  window.MikanArt = table[style] || window.MikanArtCute;

  const pixel = window.MikanArt.PIXEL === true;
  const svg = document.getElementById('pet');
  svg.setAttribute('shape-rendering', pixel ? 'crispEdges' : 'geometricPrecision');
  document.body.classList.toggle('pixel', pixel);
})();
