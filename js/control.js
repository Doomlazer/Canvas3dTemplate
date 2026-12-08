let mouseX = 0,
mouseY = 0;

// -------------------------
// INPUT STATE
// -------------------------

const keys = {};

let mouseSensitivity = 0.0025;
let mouseLocked = false;

// Smooth movement settings
const moveSpeed = 160;
const runSpeed = 540;
const acceleration = 900;
const friction = 16;
const rotSpeed = 1.8;
const cubeRotSpeed = 1.8;

// Camera velocity
let velocityX = 0;
let velocityY = 0;
let velocityZ = 0;


// -------------------------
// MOUSE LOOK
// -------------------------

function doClick(e) {

    if (document.pointerLockElement !== c) {
        c.requestPointerLock();
    }
}

document.addEventListener("pointerlockchange", () => {
    mouseLocked = document.pointerLockElement === c;
});

function doMouseMove(e) {

    if (!mouseLocked) return;

    camera.rotationY += e.movementX * mouseSensitivity;
    camera.rotationX += e.movementY * mouseSensitivity;

    // Prevent flipping upside down
    camera.rotationX = Math.max(
        -Math.PI / 2 + 0.01,
        Math.min(
            Math.PI / 2 - 0.01,
            camera.rotationX
        )
    );
}


// -------------------------
// KEYBOARD
// -------------------------

function doKeyDown(e) {

    let key = e.key.toLowerCase();

    // Prevent browser scrolling
    if (
        ["w", "a", "s", "d", "q", "e",
         "r", "t", "i", "j", "k", "l",
         "arrowup", "arrowdown",
         "arrowleft", "arrowright"].includes(key)
    ) {
        e.preventDefault();
    }

    keys[key] = true;

    // Render modes (only once per press)
    if (!e.repeat) {

        if (key === "1") renderMode = 0;
        if (key === "2") renderMode = 1;
        if (key === "3") renderMode = 2;
    }
}

function doKeyUp(e) {

    keys[e.key.toLowerCase()] = false;
}

function clearKeys() {

    for (let key in keys) {
        keys[key] = false;
    }
}

// Prevent stuck keys when window loses focus
window.addEventListener("blur", clearKeys);


// -------------------------
// CONTROL UPDATE
// Call once per frame
// -------------------------

function updateControls(dt) {

    // Limit frame time after a pause
    dt = Math.min(dt, 0.05);

    // -------------------------
    // KEYBOARD CAMERA ROTATION
    // -------------------------

    if (keys.arrowleft) {
        camera.rotationY -= rotSpeed * dt;
    }

    if (keys.arrowright) {
        camera.rotationY += rotSpeed * dt;
    }

    if (keys.arrowup) {
        camera.rotationX -= rotSpeed * dt;
    }

    if (keys.arrowdown) {
        camera.rotationX += rotSpeed * dt;
    }

    if (keys.r) {
        camera.rotationZ -= rotSpeed * dt;
    }

    if (keys.t) {
        camera.rotationZ += rotSpeed * dt;
    }

    camera.rotationX = Math.max(
        -Math.PI / 2 + 0.01,
        Math.min(
            Math.PI / 2 - 0.01,
            camera.rotationX
        )
    );


    // -------------------------
    // MOVEMENT DIRECTION
    // -------------------------

    let forward = 0;
    let strafe = 0;
    let vertical = 0;

    if (keys.w) forward++;
    if (keys.s) forward--;

    if (keys.d) strafe++;
    if (keys.a) strafe--;

    if (keys.e) vertical++;
    if (keys.q) vertical--;

    // Normalize diagonal movement
    let length = Math.hypot(forward, strafe, vertical);

    if (length > 0) {
        forward /= length;
        strafe /= length;
        vertical /= length;
    }

    let sinY = Math.sin(camera.rotationY);
    let cosY = Math.cos(camera.rotationY);

    // Running
    let currentSpeed = keys.shift ? runSpeed : moveSpeed;

    let targetX = (forward * sinY + strafe * cosY) * currentSpeed;

    let targetZ = (forward * cosY - strafe * sinY) * currentSpeed;

    let targetY = -vertical * currentSpeed;


    // -------------------------
    // SMOOTH ACCELERATION
    // -------------------------

    let blend = 1 - Math.exp(-acceleration / moveSpeed * dt);

    velocityX += (targetX - velocityX) * blend;
    velocityY += (targetY - velocityY) * blend;
    velocityZ += (targetZ - velocityZ) * blend;

    // Apply friction when no movement keys are pressed
    if (length === 0) {

        let damping = Math.exp(-friction * dt);

        velocityX *= damping;
        velocityY *= damping;
        velocityZ *= damping;
    }

    // Apply movement with collision detection
    moveCamera(
        velocityX * dt,
        velocityY * dt,
        velocityZ * dt
    );


    // -------------------------
    // SMOOTH CUBE ROTATION
    // -------------------------

    for (let cube of cast) {

        if (keys.j) {
            cube.rotateY(cubeRotSpeed * dt);
        }

        if (keys.l) {
            cube.rotateY(-cubeRotSpeed * dt);
        }

        if (keys.i) {
            cube.rotateX(cubeRotSpeed * dt);
        }

        if (keys.k) {
            cube.rotateX(-cubeRotSpeed * dt);
        }
    }
}


function moveCamera(dx, dy, dz) {

    let radius = 5;

    // Subdivide movement to prevent tunneling
    let distance = Math.max(
        Math.abs(dx),
        Math.abs(dy),
        Math.abs(dz)
    );

    let steps = Math.max(1, Math.ceil(distance / 2));

    let stepX = dx / steps;
    let stepY = dy / steps;
    let stepZ = dz / steps;

    for (let i = 0; i < steps; i++) {

        // X axis
        let newX = camera.x + stepX;

        if (!cameraCollides(newX, camera.y, camera.z, radius)) {
            camera.x = newX;
        } else {
            velocityX = 0;
        }

        // Y axis
        let newY = camera.y + stepY;

        if (!cameraCollides(camera.x, newY, camera.z, radius)) {
            camera.y = newY;
        } else {
            velocityY = 0;
        }

        // Z axis
        let newZ = camera.z + stepZ;

        if (!cameraCollides(camera.x, camera.y, newZ, radius)) {
            camera.z = newZ;
        } else {
            velocityZ = 0;
        }
    }
}
