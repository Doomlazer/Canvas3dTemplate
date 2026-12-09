let imageData;
let pixels;
let zBuffer;
let screenWidth;
let screenHeight;

// ground grid
const GRID_SIZE = 1000;
const GRID_COLOR = [180, 205, 180];
const GROUND_COLOR = [45, 105, 48];
const GRID_FADE_DISTANCE = 12000;

const PALETTE = [
    /*'#FFFFFF',
    '#fe0202',
    '#2500f6',
    '#0ffe03',
    '#e8f906',
    '#f16704'*/
    [255, 255, 255],
    [254, 2, 2],
    [37, 0, 246],
    [15, 254, 3],
    [232, 249, 6],
    [241, 103, 4]
];

function allocateRendererBuffers() {

    screenWidth = c.width;
    screenHeight = c.height;

    imageData = ctx.createImageData(screenWidth, screenHeight);

    pixels = imageData.data;

    zBuffer = new Float32Array(screenWidth * screenHeight);

    clearRenderer();
}

function initRenderer() {
    allocateRendererBuffers();
}

function resizeRenderer() {
    allocateRendererBuffers();
}

function clearRenderer() {

    zBuffer.fill(Infinity);

    drawSky();
}

function drawSky() {

    for (let y = 0; y < c.height; y++) {

        let t = y / c.height;

        // Sky gradient
        let r = 80 + (135 - 80) * t;
        let g = 160 + (205 - 160) * t;
        let b = 230 + (255 - 230) * t;

        let ir = r | 0;
        let ig = g | 0;
        let ib = b | 0;

        let index = y * c.width * 4;

        for (let x = 0; x < c.width; x++) {

            pixels[index] = ir;
            pixels[index + 1] = ig;
            pixels[index + 2] = ib;
            pixels[index + 3] = 255;

            index += 4;
        }
    }
}



function drawGround(transform, focal, near) {

    const size = 21000;
    const groundY = 0;

    let vertices = [
        { x: -size, y: groundY, z: -size, u: -size, v: -size },
        { x:  size, y: groundY, z: -size, u:  size, v: -size },
        { x:  size, y: groundY, z:  size, u:  size, v:  size },
        { x: -size, y: groundY, z:  size, u: -size, v:  size }
    ];

    // Transform into camera space
    let points = vertices.map(p => {

        let t = transform(p);

        return {
            x: t.x,
            y: t.y,
            z: t.z,
            u: p.u,
            v: p.v
        };
    });

    // Clip the entire ground polygon against camera frustum
    points = clipGroundFrustum(points, focal, near);

    // Completely outside the camera view
    if (points.length < 3) return;

    // Project clipped polygon
    let projected = points.map(p => ({

        x: screenWidth * 0.5 + p.x * focal / p.z,
        y: screenHeight * 0.5 + p.y * focal / p.z,

        z: p.z,

        u: p.u,
        v: p.v
    }));

    // Triangulate clipped polygon
    for (let i = 1; i < projected.length - 1; i++) {

        drawTriangle(
            projected[0],
            projected[i],
            projected[i + 1],
            '#397D35',
            null,
            shadeGround
        );
    }
}

function shadeGround(worldX, worldZ, depth) {

    // Distance-based fading
    let t = Math.max(
        0,
        Math.min(1, depth / GRID_FADE_DISTANCE)
    );

    // Smooth fade
    let fade = 1 - t * t * (3 - 2 * t);

    // Grid coordinates
    let gx = worldX / GRID_SIZE;
    let gz = worldZ / GRID_SIZE;

    // Distance to nearest grid line
    let dx = Math.abs(gx - Math.round(gx));
    let dz = Math.abs(gz - Math.round(gz));

    let distanceToLine = Math.min(dx, dz);

    // Grid thickness
    let thickness = 0.025;

    // Smooth line edges
    let edge = Math.max(
        0,
        Math.min(1, (thickness + 0.01 - distanceToLine) / 0.01)
    );

    let strength = edge * fade;

    return {
        r: GROUND_COLOR[0] +
            (GRID_COLOR[0] - GROUND_COLOR[0]) * strength,

        g: GROUND_COLOR[1] +
            (GRID_COLOR[1] - GROUND_COLOR[1]) * strength,

        b: GROUND_COLOR[2] +
            (GRID_COLOR[2] - GROUND_COLOR[2]) * strength
    };
}


function isOutsideFrustum(vertices, focal, near) {

    const halfW = screenWidth * 0.5;
    const halfH = screenHeight * 0.5;

    // Each plane returns a positive value for
    // points inside the viewing volume.

    const planes = [
        p => p.z - near,                       // Near
        p => p.x + p.z * halfW / focal,        // Left
        p => p.z * halfW / focal - p.x,        // Right
        p => p.y + p.z * halfH / focal,        // Top
        p => p.z * halfH / focal - p.y        // Bottom
    ];

    for (let plane of planes) {

        // If every vertex is outside one plane,
        // the entire object can be rejected.

        let allOutside = true;

        for (let p of vertices) {

            if (plane(p) >= 0) {
                allOutside = false;
                break;
            }
        }

        if (allOutside) return true;
    }

    return false;
}


function isBackface(points) {

    if (points.length < 3) return true;

    const p0 = points[0];
    const p1 = points[1];
    const p2 = points[2];

    // Two edges
    const ax = p1.x - p0.x;
    const ay = p1.y - p0.y;
    const az = p1.z - p0.z;

    const bx = p2.x - p0.x;
    const by = p2.y - p0.y;
    const bz = p2.z - p0.z;

    // Face normal
    const nx = ay * bz - az * by;
    const ny = az * bx - ax * bz;
    const nz = ax * by - ay * bx;

    // Check for degenerate face
    const normalLengthSq =
        nx * nx +
        ny * ny +
        nz * nz;

    if (normalLengthSq < 0.00000001) return true;

    let facing =
        nx * p0.x +
        ny * p0.y +
        nz * p0.z;

    return facing <= 0;
}

function render() {

    clearRenderer();

    let edges = [];

    const focal = camera.focal_length;
    const near = 1;

    const transform = createTransformPoint();

    // Draw ground
    if (renderMode !== 2) {
        drawGround(transform, focal, near);
    }

    // Process every object
    for (let object of cast) {

        let vertices = object.vertices.map(transform);

        // FRUSTUM CULLING
        if (isOutsideFrustum(vertices, focal, near)) {
            continue;
        }

        // Process every face
        for (let faceIndex = 0; faceIndex < object.faces.length; faceIndex++) {

            let face = object.faces[faceIndex];

            if (face.length < 3) continue;

            // Validate vertex indices first
            if (face.some(index =>
                !Number.isInteger(index) ||
                index < 0 ||
                index >= vertices.length
            )) continue;

            let faceUV = object.faceUVs[faceIndex];

            if (!faceUV || faceUV.length !== face.length)
                continue;

            let points = face.map((index, i) => {

                let p = vertices[index];

                return {
                    x: p.x,
                    y: p.y,
                    z: p.z,
                    u: faceUV[i].u,
                    v: faceUV[i].v
                };
            });

            // BACKFACE CULLING
            if (isBackface(points) && renderMode != 2) continue;

            // Full camera frustum clipping
            points = clipGroundFrustum(points, focal, near);

            if (points.length < 3) continue;

            let projected = points.map(p => ({
                x: screenWidth * 0.5 + p.x * focal / p.z,
                y: screenHeight * 0.5 + p.y * focal / p.z,
                z: p.z,
                u: p.u,
                v: p.v
            }));

            if (renderMode !== 0) {
                edges.push(projected);
            }

            if (renderMode !== 2) {

                let color = PALETTE[faceIndex % PALETTE.length];

                let textureName = object.faceTextures
                    ? object.faceTextures[faceIndex]
                    : null;

                let texture = textureName
                    ? textures[textureName]
                    : null;

                for (let i = 1; i < projected.length - 1; i++) {

                    drawTriangle(
                        projected[0],
                        projected[i],
                        projected[i + 1],
                        color,
                        texture
                    );
                }
            }
        }
    }

    // Draw depth-tested edges INTO ImageData
    for (let points of edges) {

        for (let i = 0; i < points.length; i++) {

            let p1 = points[i];
            let p2 = points[(i + 1) % points.length];

            if (renderMode == 2) {
                drawDepthLine(p1, p2, '#00FF00', 2);
            } else {
                drawDepthLine(p1, p2, '#000000', 2);
            }
        }
    }

    // IMPORTANT: Update canvas AFTER triangles and edges
    ctx.putImageData(imageData, 0, 0);
}


function clipNearPlane(points, near) {

    let result = [];

    for (let i = 0; i < points.length; i++) {

        let current = points[i];
        let next = points[(i + 1) % points.length];

        let currentInside = current.z >= near;
        let nextInside = next.z >= near;

        // Both vertices are inside
        if (currentInside && nextInside) {
            result.push(next);
        }

        // Leaving the near plane
        else if (currentInside && !nextInside) {

            let t = (near - current.z) / (next.z - current.z);

            result.push({
                x: current.x + (next.x - current.x) * t,
                y: current.y + (next.y - current.y) * t,
                z: near,
                u: current.u + (next.u - current.u) * t,
                v: current.v + (next.v - current.v) * t
            });
        }

        // Entering the near plane
        else if (!currentInside && nextInside) {

            let t = (near - current.z) / (next.z - current.z);

            result.push({
                x: current.x + (next.x - current.x) * t,
                y: current.y + (next.y - current.y) * t,
                z: near,
                u: current.u + (next.u - current.u) * t,
                v: current.v + (next.v - current.v) * t
            });

            result.push(next);
        }
    }

    return result;
}

function edgeIntersection(a, b, y) {

    let minY = Math.min(a.y, b.y);
    let maxY = Math.max(a.y, b.y);

    if (y < minY || y >= maxY) {
        return NaN;
    }

    let t = (y - a.y) / (b.y - a.y);

    return a.x + (b.x - a.x) * t;
}


function drawTriangle(p1, p2, p3, color, texture = null, pixelShader = null) {

    // --------------------------------------------------
    // 1. Sort vertices vertically
    // --------------------------------------------------

    let vertices = [p1, p2, p3].sort((a, b) => a.y - b.y);

    let top = vertices[0];
    let middle = vertices[1];
    let bottom = vertices[2];

    // Reject degenerate triangles
    let area =
        (p2.x - p1.x) * (p3.y - p1.y) -
        (p2.y - p1.y) * (p3.x - p1.x);

    if (Math.abs(area) < 0.00001) return;

    let r = color[0];
    let g = color[1];
    let b = color[2];

    // --------------------------------------------------
    // 3. Barycentric derivatives
    // --------------------------------------------------

    let dw1dx = (p2.y - p3.y) / area;
    let dw2dx = (p3.y - p1.y) / area;
    let dw3dx = -dw1dx - dw2dx;

    let dw1dy = (p3.x - p2.x) / area;
    let dw2dy = (p1.x - p3.x) / area;
    let dw3dy = -dw1dy - dw2dy;

    // --------------------------------------------------
    // 4. Perspective interpolation setup
    // --------------------------------------------------

    let q1 = 1 / p1.z;
    let q2 = 1 / p2.z;
    let q3 = 1 / p3.z;

    let u1 = p1.u * q1;
    let u2 = p2.u * q2;
    let u3 = p3.u * q3;

    let v1 = p1.v * q1;
    let v2 = p2.v * q2;
    let v3 = p3.v * q3;

    let dqdx =
        dw1dx * q1 +
        dw2dx * q2 +
        dw3dx * q3;

    let dudx =
        dw1dx * u1 +
        dw2dx * u2 +
        dw3dx * u3;

    let dvdx =
        dw1dx * v1 +
        dw2dx * v2 +
        dw3dx * v3;

    let dqdy =
        dw1dy * q1 +
        dw2dy * q2 +
        dw3dy * q3;

    let dudy =
        dw1dy * u1 +
        dw2dy * u2 +
        dw3dy * u3;

    let dvdy =
        dw1dy * v1 +
        dw2dy * v2 +
        dw3dy * v3;

    // --------------------------------------------------
    // 5. Determine which side the long edge occupies
    // --------------------------------------------------

    let longSlope =
        (bottom.x - top.x) /
        (bottom.y - top.y);

    let shortSlope =
        (middle.x - top.x) /
        (middle.y - top.y);

    let middleIsRight = shortSlope > longSlope;

    // --------------------------------------------------
    // 6. Edge walker setup
    // --------------------------------------------------

    function makeEdge(a, b) {

        let dy = b.y - a.y;

        if (Math.abs(dy) < 0.000001) return null;

        let slope = (b.x - a.x) / dy;

        let startY = Math.max(
            0,
            Math.ceil(a.y - 0.5)
        );

        let endY = Math.min(
            c.height,
            Math.ceil(b.y - 0.5)
        );

        return {
            x: a.x + ((startY + 0.5) - a.y) * slope,
            slope,
            startY,
            endY
        };
    }

    // Long edge
    let longEdge = makeEdge(top, bottom);

    if (!longEdge) return;

    // Upper short edge
    let upperEdge = makeEdge(top, middle);

    // Lower short edge
    let lowerEdge = makeEdge(middle, bottom);

    // --------------------------------------------------
    // 7. Rasterize a scanline
    // --------------------------------------------------

    function rasterizeSpan(y, left, right) {

        // Pixel center boundaries
        let startX = Math.max(
            0,
            Math.ceil(left - 0.5)
        );

        let endX = Math.min(
            c.width - 1,
            Math.ceil(right - 0.5) - 1
        );

        if (startX > endX) return;

        // Starting pixel center
        let px = startX + 0.5;
        let py = y + 0.5;

        // Initial barycentric coordinates
        let w1 =
            ((p2.x - px) * (p3.y - py) -
             (p2.y - py) * (p3.x - px)) / area;

        let w2 =
            ((p3.x - px) * (p1.y - py) -
             (p3.y - py) * (p1.x - px)) / area;

        let w3 = 1 - w1 - w2;

        // Perspective interpolation
        let q =
            w1 * q1 +
            w2 * q2 +
            w3 * q3;

        let u =
            w1 * u1 +
            w2 * u2 +
            w3 * u3;

        let v =
            w1 * v1 +
            w2 * v2 +
            w3 * v3;

        let index = y * c.width + startX;

        // Only visit pixels inside this span
        for (let x = startX; x <= endX; x++) {

            if (w1 >= -0.000001 &&
                w2 >= -0.000001 &&
                w3 >= -0.000001 &&
                q > 0) {

                let depth = 1 / q;

                if (depth < zBuffer[index]) {

                    zBuffer[index] = depth;

                    let offset = index * 4;

                    if (texture) {

                        let texU = u / q;
                        let texV = v / q;

                        let texel = sampleTexture(
                            texture,
                            texU,
                            texV
                        );

                        pixels[offset] = texel.r;
                        pixels[offset + 1] = texel.g;
                        pixels[offset + 2] = texel.b;

                    } else if (pixelShader) {

                        let worldX = u / q;
                        let worldZ = v / q;

                        let shaded = pixelShader(
                            worldX,
                            worldZ,
                            depth
                        );

                        pixels[offset] = shaded.r;
                        pixels[offset + 1] = shaded.g;
                        pixels[offset + 2] = shaded.b;

                    } else {

                        pixels[offset] = r;
                        pixels[offset + 1] = g;
                        pixels[offset + 2] = b;
                    }

                    pixels[offset + 3] = 255;
                }
            }

            // Increment barycentric values
            w1 += dw1dx;
            w2 += dw2dx;
            w3 += dw3dx;

            // Increment perspective attributes
            q += dqdx;
            u += dudx;
            v += dvdx;

            index++;
        }
    }

    // --------------------------------------------------
    // 8. Upper triangle section
    // --------------------------------------------------

    if (upperEdge) {

        let startY = Math.max(
            longEdge.startY,
            upperEdge.startY
        );

        let endY = Math.min(
            longEdge.endY,
            upperEdge.endY
        );

        let longX =
            longEdge.x +
            (startY - longEdge.startY) * longEdge.slope;

        let shortX =
            upperEdge.x +
            (startY - upperEdge.startY) * upperEdge.slope;

        for (let y = startY; y < endY; y++) {

            let left = middleIsRight ? longX : shortX;
            let right = middleIsRight ? shortX : longX;

            rasterizeSpan(y, left, right);

            // Walk down one scanline
            longX += longEdge.slope;
            shortX += upperEdge.slope;
        }
    }

    // --------------------------------------------------
    // 9. Lower triangle section
    // --------------------------------------------------

    if (lowerEdge) {

        let startY = Math.max(
            0,
            lowerEdge.startY
        );

        let endY = Math.min(
            c.height,
            lowerEdge.endY
        );

        let longX =
            longEdge.x +
            (startY - longEdge.startY) * longEdge.slope;

        let shortX =
            lowerEdge.x +
            (startY - lowerEdge.startY) * lowerEdge.slope;

        for (let y = startY; y < endY; y++) {

            let left = middleIsRight ? longX : shortX;
            let right = middleIsRight ? shortX : longX;

            rasterizeSpan(y, left, right);

            longX += longEdge.slope;
            shortX += lowerEdge.slope;
        }
    }
}


function drawDepthLine(p1, p2, color = '#FFFFFF', lineWidth = 1) {

    let dx = p2.x - p1.x;
    let dy = p2.y - p1.y;

    // Reject lines completely outside the screen
    if (
        Math.max(p1.x, p2.x) < 0 ||
        Math.min(p1.x, p2.x) >= screenWidth ||
        Math.max(p1.y, p2.y) < 0 ||
        Math.min(p1.y, p2.y) >= screenHeight
    ) {
        return;
    }

    let steps = Math.ceil(Math.max(
        Math.abs(dx),
        Math.abs(dy)
    ));

    if (steps === 0) steps = 1;

    let r = parseInt(color.slice(1, 3), 16);
    let g = parseInt(color.slice(3, 5), 16);
    let b = parseInt(color.slice(5, 7), 16);

    let radius = Math.max(0, Math.floor(lineWidth / 2));

    for (let i = 0; i <= steps; i++) {

        let t = i / steps;

        let x = Math.round(p1.x + dx * t);
        let y = Math.round(p1.y + dy * t);

        // Perspective-correct depth
        let invZ =
            (1 - t) / p1.z +
            t / p2.z;

        let depth = 1 / invZ;

        // Small bias to avoid self-occlusion
        let depthBias = Math.max(0.5, depth * 0.002);

        for (let oy = -radius; oy <= radius; oy++) {
            for (let ox = -radius; ox <= radius; ox++) {

                let px = x + ox;
                let py = y + oy;

                if (
                    px < 0 || px >= screenWidth ||
                    py < 0 || py >= screenHeight
                ) continue;

                let index = py * screenWidth + px;

                if (depth - depthBias <= zBuffer[index]) {

                    let offset = index * 4;

                    pixels[offset] = r;
                    pixels[offset + 1] = g;
                    pixels[offset + 2] = b;
                    pixels[offset + 3] = 255;
                }
            }
        }
    }
}


function sampleTexture(texture, u, v) {

    // Repeat UV coordinates
    u = ((u % 1) + 1) % 1;
    v = ((v % 1) + 1) % 1;

    let x = Math.floor(u * texture.width);
    let y = Math.floor(v * texture.height);

    let index = (y * texture.width + x) * 4;

    return {
        r: texture.pixels[index],
        g: texture.pixels[index + 1],
        b: texture.pixels[index + 2]
    };
}

function generatePlanarUV(points, textureScale = 100) {

    const origin = points[0];

    let axisU = null;
    let axisV = null;

    // Find first axis
    for (let i = 1; i < points.length; i++) {

        let dx = points[i].x - origin.x;
        let dy = points[i].y - origin.y;
        let dz = points[i].z - origin.z;

        let length = Math.hypot(dx, dy, dz);

        if (length > 0.00001) {

            axisU = {
                x: dx / length,
                y: dy / length,
                z: dz / length
            };

            break;
        }
    }

    if (!axisU) {
        return points.map(() => ({u: 0, v: 0}));
    }

    // Find perpendicular second axis
    for (let i = 1; i < points.length; i++) {

        let dx = points[i].x - origin.x;
        let dy = points[i].y - origin.y;
        let dz = points[i].z - origin.z;

        let dot =
            dx * axisU.x +
            dy * axisU.y +
            dz * axisU.z;

        let vx = dx - dot * axisU.x;
        let vy = dy - dot * axisU.y;
        let vz = dz - dot * axisU.z;

        let length = Math.hypot(vx, vy, vz);

        if (length > 0.00001) {

            axisV = {
                x: vx / length,
                y: vy / length,
                z: vz / length
            };

            break;
        }
    }

    if (!axisV) {
        return points.map(() => ({u: 0, v: 0}));
    }

    // Project onto face axes
    return points.map(p => {

        let dx = p.x - origin.x;
        let dy = p.y - origin.y;
        let dz = p.z - origin.z;

        return {
            u: (dx * axisU.x + dy * axisU.y + dz * axisU.z) / textureScale,
            v: (dx * axisV.x + dy * axisV.y + dz * axisV.z) / textureScale
        };
    });
}

function loadTexture(name, src) {
    let img = new Image();

    img.onload = function() {
        let canvas = document.createElement("canvas");

        canvas.width = img.width;
        canvas.height = img.height;

        let textureCtx = canvas.getContext("2d");

        textureCtx.drawImage(img, 0, 0);

        let data = textureCtx.getImageData(
            0, 0, img.width, img.height
        );

        textures[name] = {
            image: img,
            width: img.width,
            height: img.height,
            pixels: data.data
        };

        console.log("Texture loaded:", name);
    };

    img.onerror = function() {
        console.error("Failed to load texture:", src);
    };

    img.src = src;
}

function generateObjectUVs(object) {

    object.faceUVs = object.faces.map(face => {

        let points = face.map(
            index => object.vertices[index]
        );

        return generatePlanarUV(points);
    });
}

function createTransformPoint() {

    const cosY = Math.cos(camera.rotationY);
    const sinY = Math.sin(camera.rotationY);

    const cosX = Math.cos(camera.rotationX);
    const sinX = Math.sin(camera.rotationX);

    const cosZ = Math.cos(camera.rotationZ || 0);
    const sinZ = Math.sin(camera.rotationZ || 0);

    return function(p) {

        let x = p.x - camera.x;
        let y = p.y - camera.y;
        let z = p.z - camera.z;

        // Horizontal rotation
        let rx = x * cosY - z * sinY;
        let rz = x * sinY + z * cosY;

        // Vertical rotation
        let ry = y * cosX - rz * sinX;
        rz = y * sinX + rz * cosX;

        // Camera roll
        let finalX = rx * cosZ - ry * sinZ;
        let finalY = rx * sinZ + ry * cosZ;

        return {
            x: finalX,
            y: finalY,
            z: rz
        };
    };
}


function clipGroundFrustum(points, focal, near) {

    const halfW = screenWidth * 0.5;
    const halfH = screenHeight * 0.5;

    const planes = [
        p => p.z - near,                       // Near
        p => p.x + p.z * halfW / focal,        // Left
        p => p.z * halfW / focal - p.x,        // Right
        p => p.y + p.z * halfH / focal,        // Top
        p => p.z * halfH / focal - p.y         // Bottom
    ];

    for (const plane of planes) {

        if (points.length === 0) break;

        const result = [];

        for (let i = 0; i < points.length; i++) {

            const current = points[i];
            const next = points[(i + 1) % points.length];

            const d1 = plane(current);
            const d2 = plane(next);

            const currentInside = d1 >= 0;
            const nextInside = d2 >= 0;

            if (currentInside && nextInside) {

                result.push(next);

            } else if (currentInside && !nextInside) {

                const t = d1 / (d1 - d2);

                result.push({
                    x: current.x + (next.x - current.x) * t,
                    y: current.y + (next.y - current.y) * t,
                    z: current.z + (next.z - current.z) * t,
                    u: current.u + (next.u - current.u) * t,
                    v: current.v + (next.v - current.v) * t
                });

            } else if (!currentInside && nextInside) {

                const t = d1 / (d1 - d2);

                result.push({
                    x: current.x + (next.x - current.x) * t,
                    y: current.y + (next.y - current.y) * t,
                    z: current.z + (next.z - current.z) * t,
                    u: current.u + (next.u - current.u) * t,
                    v: current.v + (next.v - current.v) * t
                });

                result.push(next);
            }
        }

        points = result;
    }

    return points;
}
