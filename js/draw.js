function draw() {
    // clear
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, c.width, c.height);
    
    render();

    if (debug) {
        for (let c of cast) {
            for (let i = 0; i < c.vertices.length; i ++) {
                let p = c.vertices[i];
                ctx.strokeStyle = '#07ebef'
                ctx.strokeText(i, p.x +(getWidth()/2), p.y+(getHeight()/2))
            }
        }
    }

    //drawCursor();
}

function drawLine(l) {
    ctx.beginPath();
    ctx.moveTo(l[0], l[1]);
    for (let i = 2; i < l.length; i += 2) {
        ctx.lineTo(l[i], l[i+1]);
    }
    ctx.stroke();
}

function drawCursor() {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    let x = mouseX,
    y = mouseY;
    const line = [x,y,x,y+10,x+5,y+10,x+8,y+15,x+5,y+10,x+10,y+10,x,y];
    drawLine(line);

    if (debug) {
        ctx.font = scaleFont(0.015, "arial"); //"30px Hyperspace";
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText("x:" + (x - (getWidth()/2)) + ", y:" + (y - (getHeight()/2)), x + 10, y+20);
        //ctx.fillText("cube.vertices[0].x:" + cube.vertices[0].x + ", cube.y:" + cube.y + " " + cube.z + ", focal_length: " +camera.focal_length, x + 10, y+40);
    }
}