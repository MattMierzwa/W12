/**
 * WINDOWS 12 WEB OS - CORE 1.0 RC
 * Architecture by Lead CTO.
 * Stack: Pure ES6+, IndexedDB, DOM API, Canvas API.
 */

// ==========================================
// 1. VIRTUAL FILE SYSTEM (IndexedDB)
// ==========================================
class VFS {
    constructor() { this.dbName = 'Win12VFS'; this.version = 1; this.db = null; }
    init() {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open(this.dbName, this.version);
            req.onupgradeneeded = (e) => {
                let db = e.target.result;
                if (!db.objectStoreNames.contains('files')) {
                    db.createObjectStore('files', { keyPath: 'path' });
                }
            };
            req.onsuccess = (e) => {
                this.db = e.target.result;
                this._seedDefaults().then(resolve);
            };
            req.onerror = () => reject('VFS falhou');
        });
    }
    async _seedDefaults() {
        const root = await this.read('C:/');
        if (!root) {
            await this.write('C:/', { type: 'dir', content: [] });
            await this.write('C:/Users', { type: 'dir', content: [] });
            await this.write('C:/Users/Admin', { type: 'dir', content: ['readme.txt'] });
            await this.write('C:/Users/Admin/readme.txt', { type: 'file', content: 'Bem-vindo ao Windows 12 Web OS!' });
        }
    }
    write(path, data) {
        return new Promise((resolve) => {
            const tx = this.db.transaction('files', 'readwrite');
            tx.objectStore('files').put({ path, ...data });
            tx.oncomplete = resolve;
        });
    }
    read(path) {
        return new Promise((resolve) => {
            const tx = this.db.transaction('files', 'readonly');
            const req = tx.objectStore('files').get(path);
            req.onsuccess = () => resolve(req.result);
        });
    }
    delete(path) {
        return new Promise((resolve) => {
            const tx = this.db.transaction('files', 'readwrite');
            tx.objectStore('files').delete(path);
            tx.oncomplete = resolve;
        });
    }
}
const fs = new VFS();

// ==========================================
// 2. WINDOW MANAGER
// ==========================================
class WindowManager {
    constructor() {
        this.container = document.getElementById('window-container');
        this.windows = [];
        this.zIndexCounter = 1000;
        this.bindEvents();
    }
    createWindow(appConfig) {
        const id = `win-${Date.now()}`;
        const winEl = document.createElement('div');
        winEl.className = 'window';
        winEl.id = id;
        winEl.style.zIndex = ++this.zIndexCounter;
        winEl.style.left = `${Math.random() * 100 + 50}px`;
        winEl.style.top = `${Math.random() * 100 + 50}px`;
        
        winEl.innerHTML = `
            <div class="title-bar">
                <span>${appConfig.title}</span>
                <div class="window-controls">
                    <button class="min-btn">_</button>
                    <button class="max-btn">🗖</button>
                    <button class="close-btn">✕</button>
                </div>
            </div>
            <div class="window-content">${appConfig.html}</div>
            <div class="resize-handle"></div>
        `;
        
        this.container.appendChild(winEl);
        const winObj = { id, el: winEl, config: appConfig, isMaximized: false };
        this.windows.push(winObj);
        
        // Taskbar icon mapping
        this._updateTaskbar();

        // Init App Logic
        if(appConfig.init) appConfig.init(winEl.querySelector('.window-content'), winObj);

        this.focusWindow(winEl);
        return winObj;
    }
    
    focusWindow(winEl) {
        winEl.style.zIndex = ++this.zIndexCounter;
    }

    closeWindow(winEl) {
        winEl.remove();
        this.windows = this.windows.filter(w => w.el !== winEl);
        this._updateTaskbar();
    }

    maximizeWindow(winObj) {
        if (!winObj.isMaximized) {
            winObj.prevStyles = { width: winObj.el.style.width, height: winObj.el.style.height, left: winObj.el.style.left, top: winObj.el.style.top };
            winObj.el.style.width = '100%';
            winObj.el.style.height = 'calc(100% - 50px - 32px)'; // minus taskbar & topbar
            winObj.el.style.left = '0';
            winObj.el.style.top = '32px';
            winObj.isMaximized = true;
        } else {
            Object.assign(winObj.el.style, winObj.prevStyles);
            winObj.isMaximized = false;
        }
    }

    _updateTaskbar() {
        // Mock updating visual cues on taskbar icons
    }

    bindEvents() {
        let dragging = null, resizing = null, startX, startY, initialLeft, initialTop, initialW, initialH;

        this.container.addEventListener('mousedown', (e) => {
            const winEl = e.target.closest('.window');
            if (winEl) this.focusWindow(winEl);

            if (e.target.closest('.title-bar') && !e.target.closest('.window-controls')) {
                dragging = winEl;
                startX = e.clientX; startY = e.clientY;
                initialLeft = winEl.offsetLeft; initialTop = winEl.offsetTop;
            } else if (e.target.classList.contains('resize-handle')) {
                resizing = winEl;
                startX = e.clientX; startY = e.clientY;
                initialW = winEl.offsetWidth; initialH = winEl.offsetHeight;
            } else if (e.target.classList.contains('close-btn')) {
                this.closeWindow(winEl);
            } else if (e.target.classList.contains('max-btn')) {
                this.maximizeWindow(this.windows.find(w => w.el === winEl));
            }
        });

        document.addEventListener('mousemove', (e) => {
            if (dragging) {
                dragging.style.left = `${initialLeft + (e.clientX - startX)}px`;
                dragging.style.top = `${initialTop + (e.clientY - startY)}px`;
            }
            if (resizing) {
                resizing.style.width = `${initialW + (e.clientX - startX)}px`;
                resizing.style.height = `${initialH + (e.clientY - startY)}px`;
            }
        });

        document.addEventListener('mouseup', () => { dragging = null; resizing = null; });
    }
}
const wm = new WindowManager();

// ==========================================
// 3. APPS IMPLEMENTATION
// ==========================================
const Apps = {
    terminal: {
        title: 'Windows Terminal',
        html: `<div class="terminal-app" style="height:100%"><div class="terminal-output"></div><div class="terminal-input-line"><span>C:\\Users\\Admin&gt;</span><input type="text" autofocus></div></div>`,
        init: (container) => {
            const input = container.querySelector('input');
            const output = container.querySelector('.terminal-output');
            let pwd = 'C:/Users/Admin';
            
            input.addEventListener('keydown', async (e) => {
                if(e.key === 'Enter') {
                    const cmd = input.value.trim();
                    output.innerHTML += `<div>C:\\Users\\Admin&gt; ${cmd}</div>`;
                    input.value = '';
                    
                    const args = cmd.split(' ');
                    switch(args[0]) {
                        case 'echo': output.innerHTML += `<div>${args.slice(1).join(' ')}</div>`; break;
                        case 'clear': output.innerHTML = ''; break;
                        case 'ls': 
                            const dir = await fs.read(pwd);
                            if(dir && dir.content) output.innerHTML += `<div>${dir.content.join('  ')}</div>`;
                            break;
                        case 'whoami': output.innerHTML += `<div>desktop-admin</div>`; break;
                        case 'help': output.innerHTML += `<div>Comandos: echo, clear, ls, whoami, date, theme</div>`; break;
                        case 'date': output.innerHTML += `<div>${new Date().toString()}</div>`; break;
                        case 'theme': 
                            document.documentElement.setAttribute('data-theme', args[1] || 'dark');
                            break;
                        case '': break;
                        default: output.innerHTML += `<div>'${args[0]}' não é reconhecido como um comando interno.</div>`;
                    }
                    container.querySelector('.terminal-app').scrollTop = container.querySelector('.terminal-app').scrollHeight;
                }
            });
        }
    },
    paint: {
        title: 'Paint Pro',
        html: `
            <div class="paint-tools">
                <button data-tool="brush">🖌️</button>
                <button data-tool="bucket">🪣</button>
                <input type="color" id="paint-color" value="#000000">
                <input type="range" id="paint-size" min="1" max="20" value="5">
            </div>
            <canvas id="paint-canvas" width="600" height="350"></canvas>
        `,
        init: (container) => {
            const canvas = container.querySelector('#paint-canvas');
            const ctx = canvas.getContext('2d');
            let isDrawing = false, currentTool = 'brush';
            
            // Fix canvas resolution
            setTimeout(() => {
                canvas.width = container.clientWidth;
                canvas.height = container.clientHeight - 40;
                ctx.fillStyle = '#ffffff'; ctx.fillRect(0,0,canvas.width,canvas.height);
            }, 100);

            container.querySelectorAll('button').forEach(b => b.onclick = () => currentTool = b.dataset.tool);

            canvas.onmousedown = (e) => {
                const color = container.querySelector('#paint-color').value;
                if(currentTool === 'brush') {
                    isDrawing = true;
                    ctx.beginPath();
                    ctx.moveTo(e.offsetX, e.offsetY);
                } else if(currentTool === 'bucket') {
                    floodFill(ctx, e.offsetX, e.offsetY, hexToRgb(color));
                }
            };
            canvas.onmousemove = (e) => {
                if(isDrawing && currentTool === 'brush') {
                    ctx.lineTo(e.offsetX, e.offsetY);
                    ctx.strokeStyle = container.querySelector('#paint-color').value;
                    ctx.lineWidth = container.querySelector('#paint-size').value;
                    ctx.lineCap = 'round';
                    ctx.stroke();
                }
            };
            canvas.onmouseup = () => isDrawing = false;

            // Flood Fill Algorithm (BFS)
            function floodFill(ctx, x, y, fillColor) {
                const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const data = imgData.data;
                const startPos = (y * canvas.width + x) * 4;
                const startR = data[startPos], startG = data[startPos+1], startB = data[startPos+2];
                
                if(startR === fillColor.r && startG === fillColor.g && startB === fillColor.b) return;

                const stack = [[x, y]];
                while(stack.length) {
                    const [cx, cy] = stack.pop();
                    const pos = (cy * canvas.width + cx) * 4;
                    if(cx<0 || cx>=canvas.width || cy<0 || cy>=canvas.height) continue;
                    
                    if(Math.abs(data[pos]-startR)<5 && Math.abs(data[pos+1]-startG)<5 && Math.abs(data[pos+2]-startB)<5) {
                        data[pos] = fillColor.r; data[pos+1] = fillColor.g; data[pos+2] = fillColor.b; data[pos+3] = 255;
                        stack.push([cx+1, cy], [cx-1, cy], [cx, cy+1], [cx, cy-1]);
                    }
                }
                ctx.putImageData(imgData, 0, 0);
            }
            function hexToRgb(hex) {
                const bigint = parseInt(hex.slice(1), 16);
                return { r: (bigint >> 16) & 255, g: (bigint >> 8) & 255, b: bigint & 255 };
            }
        }
    },
    explorer: {
        title: 'Explorador de Arquivos',
        html: `
            <div class="explorer-toolbar">
                <button id="btn-up">⬆️ Acima</button>
                <span id="current-path">C:/Users/Admin</span>
            </div>
            <div class="explorer-grid" id="fs-grid"></div>
        `,
        init: async (container) => {
            let currentPath = 'C:/Users/Admin';
            const grid = container.querySelector('#fs-grid');
            const pathEl = container.querySelector('#current-path');

            const render = async () => {
                pathEl.innerText = currentPath;
                grid.innerHTML = '';
                const dir = await fs.read(currentPath);
                if(dir && dir.content) {
                    dir.content.forEach(item => {
                        const div = document.createElement('div');
                        div.className = 'file-item';
                        div.innerHTML = `<div>📄</div><div>${item}</div>`;
                        grid.appendChild(div);
                    });
                }
            };
            render();
        }
    },
    notepad: {
        title: 'Notepad++',
        html: `<textarea class="notepad-text" spellcheck="false" placeholder="Comece a digitar..."></textarea>`,
        init: () => {}
    },
    settings: {
        title: 'Configurações do Sistema',
        html: `
            <div class="settings-layout">
                <div class="settings-nav">
                    <div>🎨 Personalização</div>
                    <div>⚙️ Sistema</div>
                </div>
                <div class="settings-content">
                    <h3>Personalização</h3>
                    <br>
                    <label>Cor de Destaque (Accent):</label>
                    <input type="color" id="set-accent" value="#0078D4"><br><br>
                    <label>Opacidade / Blur (Mica):</label>
                    <input type="range" id="set-blur" min="0" max="40" value="20"><br><br>
                    <label>Tema Global:</label>
                    <select id="set-theme"><option value="light">Claro</option><option value="dark">Escuro</option></select>
                </div>
            </div>
        `,
        init: (container) => {
            const root = document.documentElement;
            container.querySelector('#set-accent').oninput = (e) => root.style.setProperty('--accent-color', e.target.value);
            container.querySelector('#set-blur').oninput = (e) => root.style.setProperty('--blur-amount', e.target.value + 'px');
            container.querySelector('#set-theme').onchange = (e) => root.setAttribute('data-theme', e.target.value);
        }
    },
    edge: {
        title: 'Edge Browser',
        html: `<div style="display:flex;flex-direction:column;height:100%;">
            <div style="padding:5px;background:#eee;display:flex;"><input type="text" value="https://example.com" style="flex-grow:1;border:1px solid #ccc;padding:2px 5px;" id="url-bar"><button id="go-btn">Ir</button></div>
            <iframe id="browser-frame" src="https://example.com" style="flex-grow:1;border:none;width:100%;"></iframe>
        </div>`,
        init: (container) => {
            container.querySelector('#go-btn').onclick = () => {
                let url = container.querySelector('#url-bar').value;
                if(!url.startsWith('http')) url = 'https://' + url;
                container.querySelector('#browser-frame').src = url;
            }
        }
    }
};

// ==========================================
// 4. SYSTEM STATE & UI CONTROLLERS
// ==========================================

// Global state initialization
document.addEventListener('DOMContentLoaded', async () => {
    // VFS Init
    await fs.init();
    
    // Boot Sequence
    setTimeout(() => {
        document.getElementById('boot-screen').classList.add('hidden');
        document.getElementById('lock-screen').classList.remove('hidden');
    }, 2500); // Simulated boot time

    // Login
    document.getElementById('login-btn').onclick = () => {
        if(document.getElementById('pin-input').value === '1234') {
            document.getElementById('lock-screen').classList.add('hidden');
            document.getElementById('desktop').classList.remove('hidden');
        } else {
            alert('PIN Incorreto. Use 1234');
        }
    };

    // Clock Logic
    setInterval(() => {
        const now = new Date();
        const timeStr = now.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        document.getElementById('top-time').innerText = timeStr;
        document.getElementById('lock-time').innerText = timeStr;
    }, 1000);

    // Desktop Icons & Start Menu Apps
    document.querySelectorAll('[data-app]').forEach(el => {
        el.addEventListener('click', () => {
            const appName = el.getAttribute('data-app');
            if(Apps[appName]) {
                wm.createWindow(Apps[appName]);
                document.getElementById('start-menu').classList.add('hidden');
            }
        });
    });

    // Start Menu Toggle
    document.getElementById('start-btn').onclick = () => {
        document.getElementById('start-menu').classList.toggle('hidden');
        document.getElementById('action-center').classList.add('hidden');
        document.getElementById('copilot-panel').classList.add('hidden');
    };

    // Action Center Toggle
    document.getElementById('notif-toggle').onclick = () => {
        document.getElementById('action-center').classList.toggle('hidden');
        document.getElementById('start-menu').classList.add('hidden');
    };

    // Brightness Slider
    document.getElementById('brightness-slider').oninput = (e) => {
        document.documentElement.style.setProperty('--brightness', `${e.target.value}%`);
    };

    // Copilot Toggle & Logic
    document.getElementById('copilot-btn').onclick = () => {
        document.getElementById('copilot-panel').classList.toggle('hidden');
    };
    
    document.getElementById('copilot-input').addEventListener('keydown', (e) => {
        if(e.key === 'Enter') {
            const val = e.target.value;
            const chat = document.getElementById('copilot-chat');
            chat.innerHTML += `<div class="msg user">${val}</div>`;
            e.target.value = '';
            
            setTimeout(() => {
                let response = "Desculpe, não entendi.";
                if(val.toLowerCase().includes('hora')) response = `Agora são ${new Date().toLocaleTimeString()}`;
                if(val.toLowerCase().includes('terminal')) { response = "Abrindo terminal..."; wm.createWindow(Apps.terminal); }
                chat.innerHTML += `<div class="msg ai">${response}</div>`;
                chat.scrollTop = chat.scrollHeight;
            }, 600);
        }
    });

    // Desktop Context Menu
    const contextMenu = document.getElementById('context-menu');
    document.getElementById('desktop').addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if(e.target.closest('#window-container') || e.target.closest('#taskbar') || e.target.closest('#top-bar')) return;
        contextMenu.style.left = `${e.clientX}px`;
        contextMenu.style.top = `${e.clientY}px`;
        contextMenu.classList.remove('hidden');
    });
    document.addEventListener('click', () => contextMenu.classList.add('hidden'));

    // Global Keybindings
    document.addEventListener('keydown', (e) => {
        if(e.metaKey && e.key === 'e') { e.preventDefault(); wm.createWindow(Apps.explorer); }
        if(e.metaKey && e.key === 'd') { 
            e.preventDefault();
            wm.windows.forEach(w => w.el.style.display = w.el.style.display === 'none' ? 'flex' : 'none');
        }
    });
});