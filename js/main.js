// canvas defined in index.html
// c = document.getElementById("canvas");
// ctx = c.getContext("2d");
let debug = false;
// 0 = solid, 1 = solid + edges, 2 = wireframe
let renderMode = 1;
const textures = {};
let lastFrame = 0;
let cast = [];
let camera;

function init() {
    window.addEventListener("keydown", doKeyDown);
    window.addEventListener("keyup", doKeyUp);
    c.addEventListener("click", doClick);
    document.addEventListener("mousemove", doMouseMove);

    doResize();
    
    loadTexture("brick", "textures/brick.jpg");
    loadTexture("wood", "textures/wood.jpg");
    loadTexture("metal", "textures/metal.jpg");

    for (let i = 0; i < 100; i ++) {
        let mDist = 40_000;
        let h = (getRandInt(1000)+20);

        let x1 = getRandInt(mDist) - mDist / 2;
        let z1 = getRandInt(mDist) - mDist / 2;

        let x2 = getRandInt(mDist) - mDist / 2;
        let z2 = getRandInt(mDist) - mDist / 2;

        cast.push(new Object3D(x1, -h/2, z1, h, 'cube', 0, 0, 0));
        cast.push(new Object3D(x2, -h/2, z2, h, 'pyramid'));
    }

    camera = new Camera();

    initRenderer();
    requestAnimationFrame(frame);
}

function frame(timestamp) {

    let dt = lastFrame === 0
        ? 0
        : (timestamp - lastFrame) / 1000;

    lastFrame = timestamp;

    // Update camera and object controls
    updateControls(dt);

    // Object-to-object collision detection
    let collisions = checkObjectCollisions();

    //for (let collision of collisions) {
    //    console.log("Collision:", collision.indexA, collision.indexB);
    //}

    // Draw scene
    draw();

    requestAnimationFrame(frame);
}
