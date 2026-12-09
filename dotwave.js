/**esse script não pertence a mim, foi criado online
/**
 * DotWave.js - An Interactive Dot Canvas JavaScript Library
 * Creates animated dots that react to cursor movement
 * @version 1.2.0 (Corrigido para funcionar atrás de elementos HTML)
 */
(function(global) {
    'use strict';
    
    /**
     * DotWave constructor
     * @param {Object} options - Configuration options
     */
    function DotWave(options) {
        // Default configuration
        this.defaults = {
            container: 'body',           // Container selector or DOM element
            numDots: 400,                // Number of dots
            dotColor: 'white',           // Dot color (CSS color)
            backgroundColor: 'black',    // Background color
            dotMinSize: 1,               // Minimum dot size
            dotMaxSize: 3,               // Maximum dot size
            dotMinOpacity: 0.5,          // Minimum dot opacity
            dotMaxOpacity: 1,            // Maximum dot opacity
            influenceRadius: 100,        // Mouse influence radius
            influenceStrength: 0.5,      // Mouse influence strength
            randomFactor: 0.05,          // Random movement factor
            friction: 0.97,              // Movement friction
            maxSpeed: 3,                 // Maximum dot speed
            reactive: true,              // Toggle for cursor reactivity
            zIndex: -1,                  // Canvas z-index
            mouseSpeedDecay: 0.85,       // How quickly mouse speed decays
            maxMouseSpeed: 15,           // Maximum mouse speed to prevent jumps
            dotStretch: true,            // Enable dot stretching based on velocity
            dotStretchMult: 10,          // How much to stretch the dots
            dotMaxStretch: 20,           // Maximum stretch amount
            rotSmoothing: false,         // Toggle for rotation smoothing of dots
            rotSmoothingIntensity: 150,  // Rotation smoothing duration in milliseconds
            dotShape: 'circle',          // Dot shape: 'circle', 'square', 'triangle', 'star', 'image' or a custom draw function
            dotImage: null,              // Image URL used when dotShape is 'image'
            dotColors: null,             // Array of colors; each dot picks one at random (overrides dotColor)
            motion: 'none',              // Autonomous motion preset: 'none', 'stream' or 'vortex'
            motionAngle: 0,              // Stream direction in degrees (0 = right, 90 = down)
            motionStrength: 0.05,        // Strength of the motion preset force
            motionCenterX: 0.5,          // Vortex center X as a fraction of canvas width (0-1)
            motionCenterY: 0.5           // Vortex center Y as a fraction of canvas height (0-1)
        };
        
        // Merge options with defaults
        this.options = this._mergeOptions(this.defaults, options || {});
        
        // Initialize properties
        this.canvas = null;
        this.ctx = null;
        this.container = null;
        this.dots = [];
        this.width = 0;
        this.height = 0;
        this.mouseX = 0;
        this.mouseY = 0;
        this.prevMouseX = 0;
        this.prevMouseY = 0;
        this.mouseSpeedX = 0;
        this.mouseSpeedY = 0;
        this.animationFrame = null;
        this.resizeTimeout = null;
        this.lastFrameTime = 0;
        this.isMouseOver = false;
        this.dotImageEl = null;
        this.dotImageReady = false;
        this._dotImageSrc = null;

        // Bind handlers so they can be properly removed on destroy
        this._boundMouseMove = this._handleMouseMove.bind(this);
        this._boundMouseLeave = this._handleMouseLeave.bind(this);
        this._boundResize = this._handleResize.bind(this);

        // Initialize the canvas
        this.init();
    }
    
    /**
     * Initialize the DotWave instance
     */
    DotWave.prototype.init = function() {
        // Get container element
        this.container = this._getContainer(this.options.container);
        if (!this.container) {
            console.error('DotWave: Container element not found');
            return;
        }
        
        // Create canvas element
        this.canvas = document.createElement('canvas');
        this.ctx = this.canvas.getContext('2d');
        
        // Set canvas styles
        this.canvas.style.position = 'absolute';
        this.canvas.style.top = '0';
        this.canvas.style.left = '0';
        this.canvas.style.width = '100%';
        this.canvas.style.height = '100%';
        this.canvas.style.zIndex = this.options.zIndex;
        this.canvas.style.pointerEvents = 'none'; // Allow clicks to pass through
        
        // Add canvas to container
        this._setupContainer();
        this.container.appendChild(this.canvas);
        
        // Set initial canvas size
        this._updateCanvasSize();

        // Start loading the dot image if one is configured
        this._loadImage();

        // Create dots
        this._createDots();
        
        // Add event listeners
        this._addEventListeners();
        
        // Start animation
        this.lastFrameTime = performance.now();
        this._animate();
    };
    
    /**
     * Set up the container element for the canvas
     */
    DotWave.prototype._setupContainer = function() {
        const containerStyle = window.getComputedStyle(this.container);
        if (containerStyle.position === 'static') {
            this.container.style.position = 'relative';
        }
        
        // Garante que o container tenha tamanho caso o CSS não tenha definido altura
        if (this.container !== document.body && this.container.getBoundingClientRect().height === 0) {
            this.container.style.position = 'fixed';
            this.container.style.top = '0';
            this.container.style.left = '0';
            this.container.style.width = '100vw';
            this.container.style.height = '100vh';
            this.container.style.zIndex = this.options.zIndex;
            this.container.style.pointerEvents = 'none';
        }

        // Set background color if specified and container is body
        if (this.options.backgroundColor && this.container === document.body) {
            document.body.style.backgroundColor = this.options.backgroundColor;
        }
    };
    
    /**
     * Get container DOM element from selector or element
     * @param {String|Element} container - Container selector or DOM element
     * @return {Element} The container element
     */
    DotWave.prototype._getContainer = function(container) {
        if (typeof container === 'string') {
            return document.querySelector(container);
        } else if (container instanceof Element) {
            return container;
        } else if (container === document.body) {
            return document.body;
        }
        return null;
    };
    
    /**
     * Merge default options with user options
     * @param {Object} defaults - Default options
     * @param {Object} options - User options
     * @return {Object} Merged options
     */
    DotWave.prototype._mergeOptions = function(defaults, options) {
        const merged = {};
        for (const key in defaults) {
            merged[key] = options[key] !== undefined ? options[key] : defaults[key];
        }
        return merged;
    };
    
    /**
     * Update canvas size to match container
     */
    DotWave.prototype._updateCanvasSize = function() {
        const rect = this.container.getBoundingClientRect();
        const newWidth = rect.width || window.innerWidth;
        const newHeight = rect.height || window.innerHeight;
        
        // Store old dimensions for dot repositioning
        const oldWidth = this.width || newWidth;
        const oldHeight = this.height || newHeight;
        
        this.width = newWidth;
        this.height = newHeight;
        
        // Set canvas size (with device pixel ratio for retina displays)
        const dpr = window.devicePixelRatio || 1;
        this.canvas.width = this.width * dpr;
        this.canvas.height = this.height * dpr;
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        
        // Redistribute existing dots proportionally to new canvas size
        if (this.dots && this.dots.length > 0 && (oldWidth !== newWidth || oldHeight !== newHeight)) {
            const scaleX = newWidth / oldWidth;
            const scaleY = newHeight / oldHeight;
            
            for (let i = 0; i < this.dots.length; i++) {
                const dot = this.dots[i];
                
                // Scale dot position proportionally
                dot.x *= scaleX;
                dot.y *= scaleY;
                
                // Clamp them to the new canvas bounds with buffer
                if (dot.x < -50) dot.x = -50;
                if (dot.x > newWidth + 50) dot.x = newWidth + 50;
                if (dot.y < -50) dot.y = -50;
                if (dot.y > newHeight + 50) dot.y = newHeight + 50;
            }
        }
        
        // Center mouse position initially
        this.mouseX = this.width / 2;
        this.mouseY = this.height / 2;
        this.prevMouseX = this.mouseX;
        this.prevMouseY = this.mouseY;
    };
    
    /**
     * Pick a color for a single dot
     * @return {String} CSS color
     */
    DotWave.prototype._pickDotColor = function() {
        const colors = this.options.dotColors;
        if (Array.isArray(colors) && colors.length > 0) {
            return colors[Math.floor(Math.random() * colors.length)];
        }
        return this.options.dotColor;
    };

    /**
     * Load the dot image when dotShape is 'image'
     */
    DotWave.prototype._loadImage = function() {
        const src = this.options.dotShape === 'image' ? this.options.dotImage : null;

        if (!src) {
            this._dotImageSrc = null;
            this.dotImageEl = null;
            this.dotImageReady = false;
            return;
        }

        if (this._dotImageSrc === src) return;

        this._dotImageSrc = src;
        this.dotImageReady = false;

        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            if (this._dotImageSrc === src) {
                this.dotImageEl = img;
                this.dotImageReady = true;
            }
        };
        img.onerror = () => {
            console.error('DotWave: Failed to load dot image: ' + src);
        };
        img.src = src;
    };

    /**
     * Create dots with random properties
     */
    DotWave.prototype._createDots = function() {
        this.dots = [];
        
        for (let i = 0; i < this.options.numDots; i++) {
            const z = Math.random();
            
            const dot = {
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                z: z,
                radius: this.options.dotMinSize + z * (this.options.dotMaxSize - this.options.dotMinSize),
                alpha: this.options.dotMinOpacity + z * (this.options.dotMaxOpacity - this.options.dotMinOpacity),
                color: this._pickDotColor(),
                vx: (Math.random() - 0.5) * 1.5,
                vy: (Math.random() - 0.5) * 1.5,
                speedMultiplier: 0.3 + z * 0.7
            };
            
            if (this.options.dotStretch) {
                if (this.options.rotSmoothing) {
                    dot.currentAngle = 0;
                    dot.targetAngle = 0;
                } else {
                    dot.currentAngle = 0;
                }
            }
            
            this.dots.push(dot);
        }
    };
    
    /**
     * Add event listeners for mouse movement and window resize
     */
    DotWave.prototype._addEventListeners = function() {
        // Escuta na window para detectar o mouse mesmo quando o canvas está atrás do conteúdo
        window.addEventListener('mousemove', this._boundMouseMove);
        document.addEventListener('mouseleave', this._boundMouseLeave);
        window.addEventListener('resize', this._boundResize);
    };
    
    /**
     * Handle mouse movement
     * @param {Event} e - Mouse event
     */
    DotWave.prototype._handleMouseMove = function(e) {
        const rect = this.container.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        if (!this.isMouseOver) {
            this.isMouseOver = true;
            this.mouseX = x;
            this.mouseY = y;
            this.prevMouseX = x;
            this.prevMouseY = y;
            return;
        }

        this.prevMouseX = this.mouseX;
        this.prevMouseY = this.mouseY;
        this.mouseX = x;
        this.mouseY = y;
        
        // Calculate raw mouse speed
        const rawSpeedX = this.mouseX - this.prevMouseX;
        const rawSpeedY = this.mouseY - this.prevMouseY;
        
        // Limit maximum mouse speed to prevent jumps
        const rawSpeed = Math.sqrt(rawSpeedX * rawSpeedX + rawSpeedY * rawSpeedY);
        if (rawSpeed > this.options.maxMouseSpeed) {
            const scale = this.options.maxMouseSpeed / rawSpeed;
            this.mouseSpeedX = rawSpeedX * scale;
            this.mouseSpeedY = rawSpeedY * scale;
        } else {
            this.mouseSpeedX = rawSpeedX;
            this.mouseSpeedY = rawSpeedY;
        }
    };
    
    /**
     * Handle mouse enter
     */
    DotWave.prototype._handleMouseEnter = function() {
        this.isMouseOver = true;
    };
    
    /**
     * Handle mouse leave
     */
    DotWave.prototype._handleMouseLeave = function() {
        this.isMouseOver = false;
        this.mouseSpeedX *= 0.5;
        this.mouseSpeedY *= 0.5;
    };
    
    /**
     * Handle window resize with debounce
     */
    DotWave.prototype._handleResize = function() {
        clearTimeout(this.resizeTimeout);
        this.resizeTimeout = setTimeout(() => {
            this._updateCanvasSize();
        }, 250);
    };
    
    /**
     * Smooth angle interpolation with proper wrapping
     */
    DotWave.prototype._lerpAngle = function(current, target, factor) {
        let diff = target - current;
        
        while (diff > Math.PI) diff -= 2 * Math.PI;
        while (diff < -Math.PI) diff += 2 * Math.PI;
        
        let result = current + diff * factor;
        
        while (result < 0) result += 2 * Math.PI;
        while (result >= 2 * Math.PI) result -= 2 * Math.PI;
        
        return result;
    };
    
    /**
     * Draw a dot (stretched or regular based on options and velocity)
     */
    DotWave.prototype._drawDot = function(dot, deltaTime) {
        const shape = this.options.dotShape;

        let stretchAmount = 0;
        if (this.options.dotStretch) {
            const vxSq = dot.vx * dot.vx;
            const vySq = dot.vy * dot.vy;
            const speed = Math.sqrt(vxSq + vySq);

            const normalizedSpeed = Math.min(speed / this.options.maxSpeed, 1);
            stretchAmount = normalizedSpeed * this.options.dotStretchMult;

            if (this.options.dotMaxStretch) {
                stretchAmount = Math.min(stretchAmount, this.options.dotMaxStretch);
            }

            if (stretchAmount < 0.01) {
                stretchAmount = 0;
            } else {
                const targetAngle = Math.atan2(dot.vy, dot.vx);

                if (this.options.rotSmoothing) {
                    dot.targetAngle = targetAngle;
                    const rotationFactor = this.options.rotSmoothingIntensity <= 0 ?
                        1 : Math.min(deltaTime / this.options.rotSmoothingIntensity, 1);
                    dot.currentAngle = this._lerpAngle(dot.currentAngle, dot.targetAngle, rotationFactor);
                } else {
                    dot.currentAngle = targetAngle;
                }
            }
        }

        if (shape === 'image') {
            this._drawImageDot(dot, stretchAmount);
            return;
        }

        const fillStyle = this._getRGBA(dot.color, dot.alpha);

        if (stretchAmount === 0 && shape === 'circle') {
            this.ctx.beginPath();
            this.ctx.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
            this.ctx.fillStyle = fillStyle;
            this.ctx.fill();
            return;
        }

        this.ctx.save();
        this.ctx.translate(dot.x, dot.y);
        if (stretchAmount > 0) {
            this.ctx.rotate(dot.currentAngle);
            this.ctx.scale((dot.radius + stretchAmount) / dot.radius, 1);
        }

        this.ctx.beginPath();
        this._traceShape(shape, dot.radius);
        this.ctx.fillStyle = fillStyle;
        this.ctx.fill();

        this.ctx.restore();
    };

    /**
     * Trace the path of a dot shape centered at the origin
     */
    DotWave.prototype._traceShape = function(shape, r) {
        const ctx = this.ctx;

        if (typeof shape === 'function') {
            shape(ctx, r);
            return;
        }

        switch (shape) {
            case 'square':
                ctx.rect(-r, -r, r * 2, r * 2);
                break;
            case 'triangle':
                ctx.moveTo(r, 0);
                ctx.lineTo(-r * 0.5, r * 0.866);
                ctx.lineTo(-r * 0.5, -r * 0.866);
                ctx.closePath();
                break;
            case 'star': {
                const innerR = r * 0.45;
                let rot = -Math.PI / 2;
                const step = Math.PI / 5;
                ctx.moveTo(Math.cos(rot) * r, Math.sin(rot) * r);
                for (let i = 0; i < 5; i++) {
                    rot += step;
                    ctx.lineTo(Math.cos(rot) * innerR, Math.sin(rot) * innerR);
                    rot += step;
                    ctx.lineTo(Math.cos(rot) * r, Math.sin(rot) * r);
                }
                ctx.closePath();
                break;
            }
            default:
                ctx.arc(0, 0, r, 0, Math.PI * 2);
        }
    };

    /**
     * Draw a dot using the configured image
     */
    DotWave.prototype._drawImageDot = function(dot, stretchAmount) {
        if (!this.dotImageReady) {
            this.ctx.beginPath();
            this.ctx.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
            this.ctx.fillStyle = this._getRGBA(dot.color, dot.alpha);
            this.ctx.fill();
            return;
        }

        const img = this.dotImageEl;
        const size = dot.radius * 2;
        const ratio = img.naturalWidth / img.naturalHeight;
        let w, h;
        if (ratio >= 1) {
            w = size;
            h = size / ratio;
        } else {
            h = size;
            w = size * ratio;
        }

        this.ctx.save();
        this.ctx.globalAlpha = dot.alpha;
        this.ctx.translate(dot.x, dot.y);
        if (stretchAmount > 0) {
            this.ctx.rotate(dot.currentAngle);
            this.ctx.scale((dot.radius + stretchAmount) / dot.radius, 1);
        }
        this.ctx.drawImage(img, -w / 2, -h / 2, w, h);
        this.ctx.restore();
    };
    
    /**
     * Animation loop
     */
    DotWave.prototype._animate = function() {
        this.animationFrame = requestAnimationFrame(this._animate.bind(this));
        
        const currentTime = performance.now();
        const deltaTimeMs = Math.min(currentTime - this.lastFrameTime, 32);
        const deltaTime = deltaTimeMs / 10;
        this.lastFrameTime = currentTime;
        
        if (this.options.reactive) {
            this.mouseSpeedX *= Math.pow(this.options.mouseSpeedDecay, deltaTime);
            this.mouseSpeedY *= Math.pow(this.options.mouseSpeedDecay, deltaTime);
        }
        
        this.ctx.clearRect(0, 0, this.width, this.height);

        if (this.options.backgroundColor !== 'transparent') {
            this.ctx.fillStyle = this.options.backgroundColor;
            this.ctx.fillRect(0, 0, this.width, this.height);
        }
        
        const randomFactor = this.options.randomFactor;
        const friction = Math.pow(this.options.friction, deltaTime);
        const maxSpeed = this.options.maxSpeed;
        const maxSpeedSq = maxSpeed * maxSpeed;
        
        let influenceRadius, influenceRadiusSq, normalizedInfluenceStrength;
        if (this.options.reactive) {
            influenceRadius = this.options.influenceRadius;
            influenceRadiusSq = influenceRadius * influenceRadius;
            normalizedInfluenceStrength = this.options.influenceStrength;
        }

        const motion = this.options.motion;
        const motionStrength = this.options.motionStrength;
        let streamVX, streamVY, vortexX, vortexY;
        if (motion === 'stream') {
            const motionAngleRad = this.options.motionAngle * Math.PI / 180;
            streamVX = Math.cos(motionAngleRad) * motionStrength;
            streamVY = Math.sin(motionAngleRad) * motionStrength;
        } else if (motion === 'vortex') {
            vortexX = this.options.motionCenterX * this.width;
            vortexY = this.options.motionCenterY * this.height;
        }
        
        for (let i = 0; i < this.dots.length; i++) {
            const dot = this.dots[i];
            
            if (this.options.reactive && this.isMouseOver) {
                const dx = this.mouseX - dot.x;
                const dy = this.mouseY - dot.y;
                const distanceSq = dx * dx + dy * dy;
                
                if (distanceSq < influenceRadiusSq) {
                    const distance = Math.sqrt(distanceSq);
                    const influence = (1 - distance / influenceRadius) * dot.z;
                    
                    dot.vx += this.mouseSpeedX * influence * normalizedInfluenceStrength * deltaTime;
                    dot.vy += this.mouseSpeedY * influence * normalizedInfluenceStrength * deltaTime;
                }
            }
            
            if (motion === 'stream') {
                dot.vx += streamVX * deltaTime;
                dot.vy += streamVY * deltaTime;
            } else if (motion === 'vortex') {
                const cdx = dot.x - vortexX;
                const cdy = dot.y - vortexY;
                const cDist = Math.sqrt(cdx * cdx + cdy * cdy) || 1;
                const nx = cdx / cDist;
                const ny = cdy / cDist;

                const inward = 0.2 * Math.min(cDist / 100, 1);
                dot.vx += (-ny - nx * inward) * motionStrength * deltaTime;
                dot.vy += (nx - ny * inward) * motionStrength * deltaTime;
            }

            dot.vx += (Math.random() - 0.5) * randomFactor * deltaTime;
            dot.vy += (Math.random() - 0.5) * randomFactor * deltaTime;
            
            dot.vx *= friction;
            dot.vy *= friction;
            
            const speedSq = dot.vx * dot.vx + dot.vy * dot.vy;
            if (speedSq > maxSpeedSq) {
                const scale = maxSpeed / Math.sqrt(speedSq);
                dot.vx *= scale;
                dot.vy *= scale;
            }
            
            dot.x += dot.vx * dot.speedMultiplier * deltaTime;
            dot.y += dot.vy * dot.speedMultiplier * deltaTime;
            
            if (dot.x < -50) dot.x = this.width + 50;
            if (dot.x > this.width + 50) dot.x = -50;
            if (dot.y < -50) dot.y = this.height + 50;
            if (dot.y > this.height + 50) dot.y = -50;
            
            this._drawDot(dot, deltaTimeMs);
        }
    };
    
    /**
     * Convert color to RGBA format
     */
    DotWave.prototype._getRGBA = function(color, alpha) {
        if (color.startsWith('rgba')) {
            return color;
        }
        
        if (color.startsWith('rgb')) {
            return color.replace('rgb', 'rgba').replace(')', `, ${alpha})`);
        }
        
        if (color.startsWith('#')) {
            const hex = color.substring(1);
            const r = parseInt(hex.length === 3 ? hex.charAt(0) + hex.charAt(0) : hex.substring(0, 2), 16);
            const g = parseInt(hex.length === 3 ? hex.charAt(1) + hex.charAt(1) : hex.substring(2, 4), 16);
            const b = parseInt(hex.length === 3 ? hex.charAt(2) + hex.charAt(2) : hex.substring(4, 6), 16);
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        }
        
        const namedColors = {
            'white': 'rgba(255, 255, 255, ' + alpha + ')',
            'black': 'rgba(0, 0, 0, ' + alpha + ')',
            'red': 'rgba(255, 0, 0, ' + alpha + ')',
            'green': 'rgba(0, 128, 0, ' + alpha + ')',
            'blue': 'rgba(0, 0, 255, ' + alpha + ')',
            'yellow': 'rgba(255, 255, 0, ' + alpha + ')',
            'orange': 'rgba(255, 165, 0, ' + alpha + ')',
            'purple': 'rgba(128, 0, 128, ' + alpha + ')',
            'pink': 'rgba(255, 192, 203, ' + alpha + ')',
            'brown': 'rgba(165, 42, 42, ' + alpha + ')',
            'gray': 'rgba(128, 128, 128, ' + alpha + ')',
            'grey': 'rgba(128, 128, 128, ' + alpha + ')',
            'cyan': 'rgba(0, 255, 255, ' + alpha + ')',
            'magenta': 'rgba(255, 0, 255, ' + alpha + ')',
            'lime': 'rgba(0, 255, 0, ' + alpha + ')',
            'maroon': 'rgba(128, 0, 0, ' + alpha + ')',
            'navy': 'rgba(0, 0, 128, ' + alpha + ')',
            'olive': 'rgba(128, 128, 0, ' + alpha + ')',
            'teal': 'rgba(0, 128, 128, ' + alpha + ')',
            'silver': 'rgba(192, 192, 192, ' + alpha + ')',
            'gold': 'rgba(255, 215, 0, ' + alpha + ')',
            'indigo': 'rgba(75, 0, 130, ' + alpha + ')',
            'violet': 'rgba(238, 130, 238, ' + alpha + ')',
            'turquoise': 'rgba(64, 224, 208, ' + alpha + ')'
        };

        return namedColors[color.toLowerCase()] || `rgba(255, 255, 255, ${alpha})`;
    };
    
    /**
     * Destroy the DotWave instance
     */
    DotWave.prototype.destroy = function() {
        if (this.animationFrame) {
            cancelAnimationFrame(this.animationFrame);
        }
        
        window.removeEventListener('mousemove', this._boundMouseMove);
        document.removeEventListener('mouseleave', this._boundMouseLeave);
        window.removeEventListener('resize', this._boundResize);
        
        if (this.canvas && this.canvas.parentNode) {
            this.canvas.parentNode.removeChild(this.canvas);
        }
        
        this.canvas = null;
        this.ctx = null;
        this.dots = [];
    };
    
    /**
     * Update options
     */
    DotWave.prototype.updateOptions = function(options) {
        options = options || {};
        this.options = this._mergeOptions(this.options, options);

        if (options.numDots !== undefined ||
            options.dotStretch !== undefined ||
            options.rotSmoothing !== undefined) {
            this._createDots();
        } else if (options.dotColor !== undefined || options.dotColors !== undefined) {
            for (let i = 0; i < this.dots.length; i++) {
                this.dots[i].color = this._pickDotColor();
            }
        }

        if (options.dotShape !== undefined || options.dotImage !== undefined) {
            this._loadImage();
        }
    };
    
    /**
     * Pause animation
     */
    DotWave.prototype.pause = function() {
        if (this.animationFrame) {
            cancelAnimationFrame(this.animationFrame);
            this.animationFrame = null;
        }
    };
    
    /**
     * Resume animation
     */
    DotWave.prototype.resume = function() {
        if (!this.animationFrame) {
            this.lastFrameTime = performance.now();
            this._animate();
        }
    };
    
    // Expose DotWave to global scope
    global.DotWave = DotWave;
    
})(typeof window !== 'undefined' ? window : this);
})(typeof window !== 'undefined' ? window : this);
