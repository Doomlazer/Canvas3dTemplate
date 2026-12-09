const Point2D = function(x,y) {this.x = x; this.y = y;}
const Point3D = function(x, y ,z) {this.x = x; this.y = y; this.z = z;}

const Camera = function(x = 0, y = -50, z = -500, focal_length = 600) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.rotationX = 0;
    this.rotationY = 0;
    this.rotationZ = 0;
    this.focal_length = focal_length;
}

const Object3D = function(x, y , z, size, type = 'cube', l = 0, h = 0, w = 0) {
    //Point3D.call(this, x, y, z);
    this.x = x;
    this.y = y;
    this.z = z;
    size *= 0.5;
    l *= 0.5;
    h *= 0.5;
    w *= 0.5;

    this.rotationX = 0;
    this.rotationY = 0;
    this.rotationZ = 0;

    this.collision = {
        enabled: true,
        type: "obb"
    };

    this.collisionAxes = [
        { x: 1, y: 0, z: 0 },
        { x: 0, y: 1, z: 0 },
        { x: 0, y: 0, z: 1 }
    ];

    if (type == 'cube') {
        this.vertices = [
            new Point3D(x - size - l, y - size - h, z - size - w),
            new Point3D(x + size + l, y - size - h, z - size - w),
            new Point3D(x + size + l, y + size + h, z - size - w), 
            new Point3D(x - size - l, y + size + h, z - size - w),
            new Point3D(x - size - l, y - size - h, z + size + w),
            new Point3D(x + size + l, y - size - h, z + size + w),
            new Point3D(x + size + l, y + size + h, z + size + w),
            new Point3D(x - size - l, y + size + h, z + size + w)
        ]

        this.faces = [
            [0,1,2,3],
            [4,5,1,0],
            [1,5,6,2],
            [3,2,6,7],
            [3,7,4,0],
            [7,6,5,4]
        ];

        this.faceTextures = [
            "brick", // front
            "brick", // top
            "brick", // right
            "brick", // bottom
            "brick", // left
            "brick" // back
        ];
    } else if (type == 'pyramid') {
        this.vertices = [
            new Point3D(x, y - size - h, z),
            new Point3D(x + size + l, y + size + h, z - size - w), 
            new Point3D(x - size - l, y + size + h, z - size - w),
            new Point3D(x + size + l, y + size + h, z + size + w),
            new Point3D(x - size - l, y + size + h, z + size + w)
        ]

        this.faces = [
            [0,1,2],
            [0,3,1],
            [0,4,3],
            [0,2,4],
            [1,3,4,2]
        ];

        this.faceTextures = [
            "wood", // front
            "wood", // right
            "wood", // back
            "wood", // left
            "wood" // Bottom
        ];
    }

    this.localBounds = getLocalBounds(this);
    generateObjectUVs(this);
}

Object3D.prototype = {
    rotateX:function(radian) {
        var cosine = Math.cos(radian);
        var sine = Math.sin(radian);
        
        for (let i = this.vertices.length - 1;i > -1; -- i) {
            let p = this.vertices[i];  
            let y = (p.y - this.y) * cosine - (p.z - this.z) * sine;
            let z = (p.y - this.y) * sine + (p.z - this.z) * cosine;
            p.y = y + this.y;
            p.z = z + this.z;
        }
        this.rotationZ += radian;
        rotateCollisionAxes(this, "x", radian);
    },
    rotateY:function(radian) {
        var cosine = Math.cos(radian);
        var sine = Math.sin(radian);
        
        for (let i = this.vertices.length - 1;i > -1; -- i) {
            let p = this.vertices[i];
            let x = (p.z - this.z) * sine + (p.x - this.x) * cosine;
            let z = (p.z - this.z) * cosine - (p.x - this.x) * sine;
            p.x = x + this.x;
            p.z = z + this.z;
        }
        this.rotationY += radian;
        rotateCollisionAxes(this, "y", radian);
    },
    rotateZ: function(radian) {
        var cosine = Math.cos(radian);
        var sine = Math.sin(radian);

        for (let i = this.vertices.length - 1; i > -1; --i) {
            let p = this.vertices[i];

            let x = (p.x - this.x) * cosine - (p.y - this.y) * sine;
            let y = (p.x - this.x) * sine + (p.y - this.y) * cosine;

            p.x = x + this.x;
            p.y = y + this.y;
        }
        this.rotationZ += radian;
        rotateCollisionAxes(this, "z", radian);
    },
    moveXYZ:function(cube, x,y,z) {
        for (let i = this.vertices.length - 1;i > -1; -- i) {
            let p = this.vertices[i];
            p.x += x //+ this.x;
            p.y += y //+ this.Y;
            p.z += z //+ this.z;
        }
        // Update object center
        this.x += x;
        this.y += y;
        this.z += z;
    }
}

function getObjectBounds(object) {

    let minX = Infinity;
    let minY = Infinity;
    let minZ = Infinity;

    let maxX = -Infinity;
    let maxY = -Infinity;
    let maxZ = -Infinity;

    for (let v of object.vertices) {

        minX = Math.min(minX, v.x);
        minY = Math.min(minY, v.y);
        minZ = Math.min(minZ, v.z);

        maxX = Math.max(maxX, v.x);
        maxY = Math.max(maxY, v.y);
        maxZ = Math.max(maxZ, v.z);
    }

    return {
        minX, minY, minZ,
        maxX, maxY, maxZ
    };
}


function cameraCollides(x, y, z, radius = 5) {

    for (let object of cast) {

        if (object.collision?.enabled === false)
            continue;

        let box = getOBB(object);

        // Camera position relative to object center
        let dx = x - box.center.x;
        let dy = y - box.center.y;
        let dz = z - box.center.z;

        // Project camera position onto object's local axes
        let localX =
            dx * box.axes[0].x +
            dy * box.axes[0].y +
            dz * box.axes[0].z;

        let localY =
            dx * box.axes[1].x +
            dy * box.axes[1].y +
            dz * box.axes[1].z;

        let localZ =
            dx * box.axes[2].x +
            dy * box.axes[2].y +
            dz * box.axes[2].z;

        // Check against expanded OBB
        if (
            Math.abs(localX) <= box.half.x + radius &&
            Math.abs(localY) <= box.half.y + radius &&
            Math.abs(localZ) <= box.half.z + radius
        ) {
            return true;
        }
    }

    return false;
}

function getLocalBounds(object) {

    let xs = object.vertices.map(v => v.x - object.x);
    let ys = object.vertices.map(v => v.y - object.y);
    let zs = object.vertices.map(v => v.z - object.z);

    return {
        minX: Math.min(...xs),
        maxX: Math.max(...xs),

        minY: Math.min(...ys),
        maxY: Math.max(...ys),

        minZ: Math.min(...zs),
        maxZ: Math.max(...zs)
    };
}

function rotateCollisionAxes(object, axis, angle) {

    let c = Math.cos(angle);
    let s = Math.sin(angle);

    for (let v of object.collisionAxes) {

        let x = v.x;
        let y = v.y;
        let z = v.z;

        if (axis === "x") {
            v.y = y * c - z * s;
            v.z = y * s + z * c;
        }

        if (axis === "y") {
            v.x = x * c + z * s;
            v.z = -x * s + z * c;
        }

        if (axis === "z") {
            v.x = x * c - y * s;
            v.y = x * s + y * c;
        }
    }
}

function getOBB(object) {

    let b = object.localBounds;

    return {
        center: {
            x: object.x,
            y: object.y,
            z: object.z
        },

        axes: object.collisionAxes,

        half: {
            x: (b.maxX - b.minX) * 0.5,
            y: (b.maxY - b.minY) * 0.5,
            z: (b.maxZ - b.minZ) * 0.5
        }
    };
}


function dot3(a, b) {
    return a.x * b.x +
           a.y * b.y +
           a.z * b.z;
}

function subtract3(a, b) {
    return {
        x: a.x - b.x,
        y: a.y - b.y,
        z: a.z - b.z
    };
}

function cross3(a, b) {
    return {
        x: a.y * b.z - a.z * b.y,
        y: a.z * b.x - a.x * b.z,
        z: a.x * b.y - a.y * b.x
    };
}

function normalize3(v) {

    let length = Math.hypot(v.x, v.y, v.z);

    if (length < 0.000001) return null;

    return {
        x: v.x / length,
        y: v.y / length,
        z: v.z / length
    };
}


function obbIntersects(a, b) {

    let A = a.axes;
    let B = b.axes;

    let ah = [a.half.x, a.half.y, a.half.z];
    let bh = [b.half.x, b.half.y, b.half.z];

    let displacement = subtract3(b.center, a.center);

    let testAxes = [
        ...A,
        ...B
    ];

    // Cross products of all pairs of box axes
    for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {

            let axis = normalize3(cross3(A[i], B[j]));

            if (axis) testAxes.push(axis);
        }
    }

    // Test all separating axes
    for (let axis of testAxes) {

        let distance = Math.abs(dot3(displacement, axis));

        let radiusA =
            ah[0] * Math.abs(dot3(A[0], axis)) +
            ah[1] * Math.abs(dot3(A[1], axis)) +
            ah[2] * Math.abs(dot3(A[2], axis));

        let radiusB =
            bh[0] * Math.abs(dot3(B[0], axis)) +
            bh[1] * Math.abs(dot3(B[1], axis)) +
            bh[2] * Math.abs(dot3(B[2], axis));

        if (distance > radiusA + radiusB) {
            return false;
        }
    }

    return true;
}

function checkObjectCollisions() {

    let collisions = [];

    for (let i = 0; i < cast.length; i++) {

        let a = cast[i];

        if (a.collision?.enabled === false)
            continue;

        for (let j = i + 1; j < cast.length; j++) {

            let b = cast[j];

            if (b.collision?.enabled === false)
                continue;

            let boxA = getOBB(a);
            let boxB = getOBB(b);

            if (obbIntersects(boxA, boxB)) {

                collisions.push({
                    objectA: a,
                    objectB: b,
                    indexA: i,
                    indexB: j
                });
            }
        }
    }

    return collisions;
}