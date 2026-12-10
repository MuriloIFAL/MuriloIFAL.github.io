/** o Dotwave nao foi feito por mim, foi encontrado na internet e usado em meu repositório.*/
/*

 * DotWave.js - An Interactive Dot Canvas JavaScript Library
 * Creates animated dots that react to cursor movement
 * @version 1.2.0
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
        // Only modify position if it's static
        const containerStyle = window.getComputedStyle(this.container);
        if (containerStyle.position === 'static') {
            this.container.style.position = 'relative';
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
        const newWidth = rect.width;
        const newHeight = rect.height;
        
        // Store old dimensions for dot repositioning
        const oldWidth = this.width || newWidth;
        const oldHeight = this.height || newHeight;
        
        this.width = newWidth;
        this.height = newHeight;
        
        // Set canvas size (with device pixel ratio for retina displays)
        const dpr = window.devicePixelRatio || 1;
        this.canvas.width = this.width * dpr;
        this.canvas.height = this.height * dpr;
        this.ctx.scale(dpr, dpr);
        
        // Redistribute existing dots proportionally to new canvas size
        if (this.dots && this.dots.length > 0 && (oldWidth !== newWidth || oldHeight !== newHeight)) {
            const scaleX = newWidth / oldWidth;
            const scaleY = newHeight / oldHeight;
            
            for (let i = 0; i < this.dots.length; i++) {
                const dot = this.dots[i];
                
                // Scale dot position proportionally
                dot.x *= scaleX;
                dot.y *= scaleY;
                
                // Handle dots that were in the offscreen buffer area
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
     * Uses a random entry from the dotColors palette when provided,
     * otherwise falls back to dotColor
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
     * Dots are drawn as regular circles until the image finishes loading
     */
    DotWave.prototype._loadImage = function() {
        const src = this.options.dotShape === 'image' ? this.options.dotImage : null;

        if (!src) {
            this._dotImageSrc = null;
            this.dotImageEl = null;
            this.dotImageReady = false;
            return;
        }

        // Skip reload if the same image is already loading or loaded
        if (this._dotImageSrc === src) return;

        this._dotImageSrc = src;
        this.dotImageReady = false;

        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            // Ignore stale loads if the image was changed in the meantime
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
            // z represents depth (0 = far, 1 = close)
            const z = Math.random();
            
            const dot = {
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                z: z, // Depth value
                radius: this.options.dotMinSize + z * (this.options.dotMaxSize - this.options.dotMinSize),
                alpha: this.options.dotMinOpacity + z * (this.options.dotMaxOpacity - this.options.dotMinOpacity),
                color: this._pickDotColor(),
                vx: (Math.random() - 0.5) * 1.5,
                vy: (Math.random() - 0.5) * 1.5,
                // Deeper dots move slower to create parallax effect
                speedMultiplier: 0.3 + z * 0.7
            };
            
            // Only add rotation properties if stretching is enabled
            if (this.options.dotStretch) {
                if (this.options.rotSmoothing) {
                    // Smooth rotation: track current and target angles
                    dot.currentAngle = 0;
                    dot.targetAngle = 0;
                } else {
                    // Instant rotation: only need current angle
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
        // Mouse movement listeners
        this.container.addEventListener('mousemove', this._handleMouseMove.bind(this));
        this.container.addEventListener('mouseenter', this._handleMouseEnter.bind(this));
        this.container.addEventListener('mouseleave', this._handleMouseLeave.bind(this));
        
        // Window resize
        window.addEventListener('resize', this._handleResize.bind(this));
    };
    
    /**
     * Handle mouse movement
     * @param {Event} e - Mouse event
     */
    DotWave.prototype._handleMouseMove = function(e) {
        if (!this.isMouseOver) return;
        
        const rect = this.container.getBoundingClientRect();
        this.prevMouseX = this.mouseX;
        this.prevMouseY = this.mouseY;
        this.mouseX = e.clientX - rect.left;
        this.mouseY = e.clientY - rect.top;
        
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
        // Gradually reduce mouse speed when leaving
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
     * @param {Number} current - Current angle
     * @param {Number} target - Target angle
     * @param {Number} factor - Interpolation factor (0-1)
     * @return {Number} New interpolated angle
     */
    DotWave.prototype._lerpAngle = function(current, target, factor) {
        // Calculate the shortest angular distance
        let diff = target - current;
        
        // Wrap the difference to [-π, π]
        while (diff > Math.PI) diff -= 2 * Math.PI;
        while (diff < -Math.PI) diff += 2 * Math.PI;
        
        // Interpolate and wrap result
        let result = current + diff * factor;
        
        // Keep angle in [0, 2π] range
        while (result < 0) result += 2 * Math.PI;
        while (result >= 2 * Math.PI) result -= 2 * Math.PI;
        
        return result;
    };
    
    /**
     * Draw a dot (stretched or regular based on options and velocity)
     * @param {Object} dot - The dot object
     * @param {Number} deltaTime - Time elapsed since last frame
     */
    DotWave.prototype._drawDot = function(dot, deltaTime) {
        const shape = this.options.dotShape;

        // Calculate stretch amount and rotation when stretching is enabled
        let stretchAmount = 0;
        if (this.options.dotStretch) {
            const vxSq = dot.vx * dot.vx;
            const vySq = dot.vy * dot.vy;
            const speed = Math.sqrt(vxSq + vySq);

            // Calculate stretch amount proportional to speed
            const normalizedSpeed = Math.min(speed / this.options.maxSpeed, 1);
            stretchAmount = normalizedSpeed * this.options.dotStretchMult;

            // Apply maximum stretch limit if defined
            if (this.options.dotMaxStretch) {
                stretchAmount = Math.min(stretchAmount, this.options.dotMaxStretch);
            }

            if (stretchAmount < 0.01) {
                // No significant stretch, skip rotation handling
                stretchAmount = 0;
            } else {
                // Calculate target angle based on velocity
                const targetAngle = Math.atan2(dot.vy, dot.vx);

                // Handle rotation based on rotSmoothing setting
                if (this.options.rotSmoothing) {
                    // Smooth rotation: interpolate towards target
                    dot.targetAngle = targetAngle;

                    // Calculate rotation lerp factor based on deltaTime and rotSmoothingIntensity
                    const rotationFactor = this.options.rotSmoothingIntensity <= 0 ?
                        1 : Math.min(deltaTime / this.options.rotSmoothingIntensity, 1);

                    // Smoothly interpolate current angle towards target
                    dot.currentAngle = this._lerpAngle(dot.currentAngle, dot.targetAngle, rotationFactor);
                } else {
                    // Instant rotation: directly set angle
                    dot.currentAngle = targetAngle;
                }
            }
        }

        // Image dots are drawn separately
        if (shape === 'image') {
            this._drawImageDot(dot, stretchAmount);
            return;
        }

        const fillStyle = this._getRGBA(dot.color, dot.alpha);

        // Fast path: default circle without stretch
        if (stretchAmount === 0 && shape === 'circle') {
            this.ctx.beginPath();
            this.ctx.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
            this.ctx.fillStyle = fillStyle;
            this.ctx.fill();
            return;
        }

        // Transformed path: rotate towards velocity and stretch along the movement axis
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
     * @param {String|Function} shape - Shape name or custom draw function
     * @param {Number} r - Dot radius
     */
    DotWave.prototype._traceShape = function(shape, r) {
        const ctx = this.ctx;

        // Custom shapes: a function that traces a path centered at (0, 0)
        if (typeof shape === 'function') {
            shape(ctx, r);
            return;
        }

        switch (shape) {
            case 'square':
                ctx.rect(-r, -r, r * 2, r * 2);
                break;
            case 'triangle':
                // Equilateral triangle pointing in the direction of travel
                ctx.moveTo(r, 0);
                ctx.lineTo(-r * 0.5, r * 0.866);
                ctx.lineTo(-r * 0.5, -r * 0.866);
                ctx.closePath();
                break;
            case 'star': {
                // Five-pointed star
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
     * Falls back to a circle while the image is loading
     * @param {Object} dot - The dot object
     * @param {Number} stretchAmount - Stretch amount along the movement axis
     */
    DotWave.prototype._drawImageDot = function(dot, stretchAmount) {
        if (!this.dotImageReady) {
            this.ctx.beginPath();
            this.ctx.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
            this.ctx.fillStyle = this._getRGBA(dot.color, dot.alpha);
            this.ctx.fill();
