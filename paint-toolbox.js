export const paintTools = [
  ['lasso','tool-free_form_selection','Free-Form Selection','M'], ['select','tool-rect_selection','Rectangular Selection','S'],
  ['ovalSelect','tool-elliptical_selection','Elliptical Selection','I'], ['text','tool-text','Text','T'],
  ['line','tool-line','Line','L'], ['pen','tool-pen','Pen','P'],
  ['eraser','tool-eraser','Eraser','A'], ['brush','tool-brush','Brush','B'],
  ['fill','tool-flood_fill','Flood Fill','F'], ['picker','tool-color_picker','Color Picker','C'],
  ['coloreraser','tool-color_eraser','Color Eraser','O'], ['spray','tool-spraycan','Spraycan','Y'],
  ['roundrect','tool-rounded_rectangle','Rounded Rectangle','U'], ['rect','tool-rectangle','Rectangle','R'],
  ['polygon','tool-polygon','Polygon','G'], ['ellipse','tool-ellipse','Ellipse','E'],
  ['polyline','tool-polyline','Connected Lines','N'], ['curve','tool-curve','Curve','V'],
  ['zoom','zoom-tool','Zoom','Z']
];
export const zoomLevels = [10,25,33,50,67,75,100,200,300,400,600,800,1000,1200,1600,2400,3200,4000,5000,6000,7000,10000];
export const selectionTools = ['select','lasso','ovalSelect'];
export const brushTools = ['pen','brush','eraser','coloreraser','spray'];
export const brushSizes = {circle:[9,5,1],square:[9,5,2],slash:[9,5,3],backslash:[9,5,3]};
export function sizeOptions(paint) {
  const t = paint.tool;
  const choices = t === 'brush' ? Object.entries(brushSizes).flatMap(([shape,sizes]) => sizes.map(size => [shape,size]))
    : (t === 'spray' ? [9,17,29] : [2,3,5,9,17,29]).map(size => [t === 'spray' ? 'spray' : 'square',size]);
  return '<div class="kp-tip-grid">' + choices.map(([shape,size]) => {
    const active = size === paint.size && (t !== 'brush' || shape === paint.brushShape);
    const title = shape + ' · ' + size + ' px';
    return '<button data-kp-tip="' + shape + '" data-kp-size="' + size + '" aria-pressed="' + active + '" title="' + title + '" aria-label="' + title + '"><i class="kp-tip-' + shape + '" style="--tip:' + Math.min(size,15) + 'px"></i></button>';
  }).join('') + '</div>';
}
export function similarityMatches(data, offset, color, tolerance) {
  if (data[offset+3] === 0 || color[3] === 0) return data[offset+3] === color[3];
  for (let k=0;k<4;k++) if (Math.abs(data[offset+k] - color[k]) > tolerance) return false;
  return true;
}
export function shapeEndpoints(a,b,tool,keys) {
  let dx=b.x-a.x, dy=b.y-a.y;
  if (tool === 'line' || tool === 'curve' || tool === 'polygon' || tool === 'polyline') {
    if (keys.shiftKey || keys.ctrlKey) {
      const angle=Math.atan2(dy,dx), len=Math.hypot(dx,dy);
      const snap = step => Math.round(angle/step)*step;
      const shift=snap(Math.PI/4), ctrl=snap(Math.PI/6);
      const target = !keys.ctrlKey ? shift : !keys.shiftKey ? ctrl : Math.abs(angle-ctrl)<Math.abs(angle-shift) ? ctrl : shift;
      dx=Math.round(Math.cos(target)*len); dy=Math.round(Math.sin(target)*len);
    }
    return [a,{x:a.x+dx,y:a.y+dy}];
  }
  if (keys.shiftKey) {
    const side=Math.max(Math.abs(dx),Math.abs(dy));
    dx=(dx<0?-1:1)*side; dy=(dy<0?-1:1)*side;
  }
  return [keys.ctrlKey ? {x:a.x-dx,y:a.y-dy} : a,{x:a.x+dx,y:a.y+dy}];
}
