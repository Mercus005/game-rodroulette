// Everything you can swap lives here. Missing files fall back to placeholders.
const ASSETS={
 cards:'cards/', // one PNG per card id, e.g. cards/skip.png
 back:'cards/back.png',
 overlay:false, // true draws a frame and the card name over your art
 pixel:1, // render divisor: 1 is sharp, 2 or 3 gives a chunky look
 // pos, rot (radians) and scale tune how a model sits in the scene
 hands:{url:'assets/hands.glb',pos:[0,-1.5,-2],rot:[0,0,0],scale:1},
 dealer:{url:'assets/dealer.glb',pos:[-3.8,0,-8.6],rot:[0,.45,0],scale:1},
 player:{url:'assets/player.glb',pos:[0,0,0],rot:[0,0,0],scale:1},
 // spinNode is the object name of the drum, spinAxis the axis it turns around
 revolver:{url:'assets/revolver.glb',pos:[0,0,0],rot:[0,0,0],scale:1,spinNode:'',spinAxis:'y'},
 table:{url:'assets/table.glb',pos:[0,0,0],rot:[0,0,0],scale:1},
 sfx:{play:'sfx/play.mp3',click:'sfx/click.mp3',bang:'sfx/bang.mp3',turn:'sfx/turn.mp3'}
};
const MAX_SEATS=8;
