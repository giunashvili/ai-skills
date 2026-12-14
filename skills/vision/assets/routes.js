(() => {
    'use strict';
    const id = name => document.getElementById(name);
    const report = JSON.parse(id('report-data').textContent);
    const routes = report.routes;
    const states = new Map(Object.entries({added:'Added', modified:'Modified', removed:'Removed', renamed:'Renamed', context:'Context'}));
    const palette = {added:'#56d38c', modified:'#79c0ff', removed:'#ff9492', renamed:'#d2a8ff', context:'#aab7c5'};
    const shapes = {
        root: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
        route: 'M3 18h4a5 5 0 0 0 5-5v-2a5 5 0 0 1 5-5h4m-4-4 4 4-4 4',
        controller: 'M9 3H7a2 2 0 0 0-2 2v4c0 2-1 3-3 3 2 0 3 1 3 3v4a2 2 0 0 0 2 2h2M15 3h2a2 2 0 0 1 2 2v4c0 2 1 3 3 3-2 0-3 1-3 3v4a2 2 0 0 1-2 2h-2',
        chevron: 'm9 5 7 7-7 7',
    };
    const viewport = id('viewport');
    const nodes = id('nodes');
    const edges = id('edges');
    const dialog = id('detail');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const narrow = matchMedia('(max-width: 600px)');
    const camera = new VisionCamera({viewport, world:id('world')});
    const links = new Map();
    const shown = new Map();
    let visible = new Set();
    let frame = 0;
    const kinds = {root: 'Application', route: 'Route', controller: 'Controller'};

    function element(tag, cls, value) {
        const item = document.createElement(tag);
        if (cls) item.className = cls;
        if (value != null) item.textContent = value;
        return item;
    }
    function svg(tag, attrs) {
        const item = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const [name,value] of Object.entries(attrs)) item.setAttribute(name, value);
        return item;
    }
    function icon(name) {
        const item = svg('svg',{viewBox:'0 0 24 24','aria-hidden':'true',fill:'none',stroke:'currentColor','stroke-width':1.6,'stroke-linecap':'round','stroke-linejoin':'round'});
        item.append(svg('path',{d:shapes[name]}));
        return item;
    }
    const count = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
    function revision(value) { return /^[\da-f]{40,64}$/i.test(value) ? value.slice(0,10) : value; }
    const refs = [report.base, report.head].filter(Boolean);
    document.title = report.title + ' · Vision';
    id('repo').textContent = report.repository || '';
    id('range').textContent = refs.map(revision).join(' → ');
    id('range').title = refs.join(' → ');
    id('context').hidden = !(report.repository || refs.length);
    if (report.scopeNote) {
        id('scope-note').querySelector('span').textContent = report.scopeNote;
        id('scope-note').hidden = false;
    }

    function makeNode(data, type, parent) {
        const node = {
            data, type, parent, name: type === 'root' ? data.application : data.label,
            kind: kinds[type],
            status: states.has(data.status) ? data.status : 'context',
            expanded: type === 'root' || (type === 'route' && Boolean(data.controller)), children: [],
        };
        if (type === 'root') node.children = routes.map(route => makeNode(route, 'route', node));
        if (type === 'route' && data.controller) node.children = [makeNode(data.controller, 'controller', node)];
        return node;
    }
    const root = makeNode(report, 'root', null);
    let openOrder = [root, ...root.children].filter(node => node.expanded && node.children.length);
    const totals = new Map();
    for (const route of root.children) totals.set(route.status,(totals.get(route.status) || 0) + 1);

    function inspect(node) {
        const data = node.data;
        id('detail-title').textContent = node === root ? report.title : node.name;
        id('detail-kind').textContent = node === root ? 'Pull request' : node.kind;
        const status = id('detail-state');
        status.hidden = !data.status;
        status.dataset.status = node.status;
        status.textContent = states.get(node.status);
        const content = id('detail-content');
        content.replaceChildren();
        function section(label, value, tag = 'p') {
            if (value == null || value === '' || (Array.isArray(value) && !value.length)) return;
            const part = element('section');
            part.append(element('h3', '', label));
            if (Array.isArray(value)) {
                const list = element('ul');
                for (const text of value) list.append(element('li','',text));
                part.append(list);
            } else {
                part.append(element(tag,'',value));
            }
            content.append(part);
        }
        if (node === root) {
            section('Application', report.application);
            section('Summary', report.summary);
            section('Repository', report.repository, 'pre');
            section('Base', report.base, 'pre');
            section('Head', report.head, 'pre');
            section('Routes', routes.length ? Array.from(totals, ([key,n]) => states.get(key) + ' · ' + n) : 'No changed routes.');
            section('Review scope', report.scopeNote);
        } else if (node.type === 'controller') {
            section('Method', data.method, 'pre');
            section('Route', node.parent.name, 'pre');
        } else {
            section('Summary',data.summary);
            section('Before',data.before,'pre');
            section('After',data.after,'pre');
        }
        if (node !== root) section('Evidence',data.evidence);
        dialog.showModal();
        id('close-detail').focus({preventScroll:true});
    }
    id('close-detail').addEventListener('click', () => dialog.close());
    id('overview').addEventListener('click', () => inspect(root));

    function createCard(node) {
        const article = element('article','node');
        article.dataset.kind = node.type;
        if (node.data.status) article.dataset.status = node.status;
        const button = element('button','node-main');
        button.type = 'button';
        const head = element('span','node-head');
        head.append(icon(node.type),element('span','kind',node.kind));
        if (node.data.status) head.append(element('span','state',states.get(node.status)));
        button.append(head,element('span','node-name',node.name));
        if (node.data.method) button.append(element('span','method',node.data.method));
        if (node.data.previous) {
            const previous = element('span','previous','Previously ');
            previous.append(element('s','',node.data.previous));
            button.append(previous);
        }
        if (node !== root && node.data.summary) button.append(element('span','description',node.data.summary));
        const tail = element('span','node-tail');
        const branch = node.children.length > 0;
        const childrenLabel = count(node.children.length, node === root ? 'changed route' : 'controller');
        if (branch) {
            tail.append(icon('chevron'),element('span','',childrenLabel));
        } else {
            tail.textContent = node === root ? 'No changed routes' : node.type === 'controller' ? 'View details' : 'View changes';
        }
        button.append(tail);
        article.append(button);
        button.addEventListener('click', () => branch ? toggle(node) : inspect(node));
        button.setAttribute('aria-label', node.name + (branch ? ', '+childrenLabel : ', view details') +
            (node.data.status ? ', '+states.get(node.status) : ''));
        if (branch && node.type === 'route') {
            const changes = element('button', 'details-button', 'View changes');
            changes.type = 'button';
            changes.setAttribute('aria-label', 'View changes for ' + node.name);
            changes.addEventListener('click', () => inspect(node));
            article.append(changes);
        }
        article.addEventListener('focusin', event => {
            if (!node.position || !event.target.matches(':focus-visible')) return;
            camera.reveal(box(node),box(node));
        });
        node.card = article;
        node.button = button;
    }

    function measure(node) {
        if (!node.card) createCard(node);
        if (!node.card.isConnected) nodes.append(node.card);
        if (node.children.length) node.button.setAttribute('aria-expanded',String(node.expanded));
        visible.add(node);
        node.width = node.card.offsetWidth;
        node.height = node.card.offsetHeight;
        const children = node.expanded ? node.children : [];
        children.forEach(measure);
        node.childHeight = children.reduce((sum, child) => sum + child.span, 0) + Math.max(0,children.length-1)*24;
        node.span = Math.max(node.height, node.childHeight);
    }
    function place(node,x,top) {
        node.position = {x,y:top+(node.span-node.height)/2};
        if (!node.expanded || !node.children.length) return;
        let y = top + (node.span-node.childHeight)/2;
        for (const child of node.children) {
            place(child,x+node.width+(narrow.matches ? 36 : 74),y);
            y += child.span+24;
        }
        if (node === root && node.expanded && node.children.length > 4) {
            const first = node.children[0], last = node.children[3];
            node.position.y = (first.position.y+first.height/2+last.position.y+last.height/2-node.height)/2;
        }
    }
    function box(node) { return {...node.position,width:node.width,height:node.height}; }
    function bounds(items) {
        let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
        for (const node of items) {
            left = Math.min(left,node.position.x);
            top = Math.min(top,node.position.y);
            right = Math.max(right,node.position.x+node.width);
            bottom = Math.max(bottom,node.position.y+node.height);
        }
        return {x:left-4,y:top-4,width:right-left+8,height:bottom-top+8};
    }
    function installLink(node) {
        if (node === root || links.has(node)) return;
        const color = node.data.status ? palette[node.status] : '#79c0ff';
        const group = svg('g',{});
        const path = svg('path',{stroke:color,'stroke-opacity':'.63','stroke-width':1.65,fill:'none'});
        const dot = () => svg('circle',{r:2.5, fill:color});
        const start = dot(), end = dot();
        group.append(path,start,end);
        edges.append(group);
        links.set(node,{group,path,start,end});
    }
    function drawLink(node) {
        const a = shown.get(node.parent), b = shown.get(node);
        const {group,path,start,end} = links.get(node);
        const x = a.x+node.parent.width, y = a.y+node.parent.height/2, ex = b.x, ey = b.y+node.height/2;
        const mid = (x+ex)/2;
        path.setAttribute('d','M'+x+' '+y+' C'+mid+' '+y+' '+mid+' '+ey+' '+ex+' '+ey);
        start.setAttribute('cx',x); start.setAttribute('cy',y);
        end.setAttribute('cx',ex); end.setAttribute('cy',ey);
        group.style.opacity = Math.min(a.opacity,b.opacity,Math.max(0,(ex-x)/6));
    }
    function paint(node,point) {
        shown.set(node,point);
        node.card.style.transform = 'translate('+point.x+'px,'+point.y+'px)';
        node.card.style.opacity = point.opacity;
    }
    function finish() {
        for (const node of shown.keys()) {
            if (visible.has(node)) continue;
            node.card.remove();
            shown.delete(node);
            links.get(node)?.group.remove();
            links.delete(node);
        }
    }
    function animate(anchor, was) {
        cancelAnimationFrame(frame);
        for (const node of visible) installLink(node);
        if (!anchor || motion.matches) {
            for (const node of visible) {
                node.card.inert = false;
                paint(node,{...node.position,opacity:1});
            }
            finish();
            for (const node of links.keys()) drawLink(node);
            return;
        }
        const dx = anchor.position.x-was.x, dy = anchor.position.y-was.y;
        const collapsePoint = node => ({
            x: Math.max(anchor.position.x+anchor.width+4,node.position.x-56),
            y: anchor.position.y+(anchor.height-node.height)/2+(node.position.y-anchor.position.y)*.14,
            opacity:0,
        });
        const moving = [];
        for (const node of new Set([...shown.keys(),...visible])) {
            const old = shown.get(node);
            const start = old ? {x:old.x+dx, y:old.y+dy, opacity:old.opacity} : collapsePoint(node);
            const active = visible.has(node);
            const end = active ? {...node.position,opacity:1} : collapsePoint(node);
            node.card.inert = !active;
            paint(node,start);
            if (start.x!==end.x || start.y!==end.y || start.opacity!==end.opacity) moving.push({node,start,end});
        }
        const affected = new Set(moving.map(({node})=>node));
        const movingLinks = Array.from(links.keys()).filter(node=>affected.has(node)||affected.has(node.parent));
        for (const node of links.keys()) drawLink(node);
        const began = performance.now();
        function step(now) {
            const t = motion.matches ? 1 : Math.min(1, Math.max(0,(now-began)/240));
            const k = 1-(1-t)**3;
            for (const {node,start,end} of moving) paint(node,{
                x:start.x+(end.x-start.x)*k,y:start.y+(end.y-start.y)*k,opacity:start.opacity+(end.opacity-start.opacity)*k,
            });
            movingLinks.forEach(drawLink);
            if (t<1) frame=requestAnimationFrame(step);
            else finish();
        }
        frame=requestAnimationFrame(step);
    }
    function render(anchor) {
        const was = anchor && shown.get(anchor);
        visible = new Set();
        measure(root);
        place(root,0,0);
        animate(anchor,was);
        const all = bounds(visible);
        edges.setAttribute('width',Math.ceil(all.x+all.width+1));
        edges.setAttribute('height',Math.ceil(all.y+all.height+1));
        const options = {padding:narrow.matches?12:32, verticalPadding:24, maxScale:1.1};
        if (!anchor) {
            camera.fit(all,options);
            if (camera.scale<.72 && root.expanded && routes.length > 4) camera.fit(bounds([root,...root.children.slice(0,4)]),options);
            camera.setBounds(all,options);
            return;
        }
        camera.setBounds(all,options);
        camera.paint(camera.x+(was.x-anchor.position.x)*camera.scale,camera.y+(was.y-anchor.position.y)*camera.scale,camera.scale);
        const center = node => node.position.y+node.height/2;
        const nearest = anchor.expanded ? anchor.children.reduce((best,next)=>
            Math.abs(center(next)-center(anchor))<Math.abs(center(best)-center(anchor))?next:best) : anchor;
        camera.reveal(box(anchor),bounds([anchor,nearest]));
    }
    function toggle(node) {
        node.expanded = !node.expanded;
        render(node);
        openOrder = openOrder.filter(item => item !== node && item.expanded && visible.has(item));
        if (node.expanded) openOrder.push(node);
    }
    document.addEventListener('keydown', event => {
        if (event.key!=='Escape' || dialog.open || !openOrder.length) return;
        const node=openOrder[openOrder.length-1];
        event.preventDefault();
        toggle(node);
        node.button.focus({preventScroll:true});
    });
    id('plus').addEventListener('click',()=>camera.zoomBy(1.25));
    id('minus').addEventListener('click',()=>camera.zoomBy(.8));
    id('fit').addEventListener('click',()=>camera.reset());
    viewport.addEventListener('visionzoom',event=>{id('zoom-level').value=Math.round(event.detail*100)+'%'});
    let resizeFrame;
    new ResizeObserver(()=>{
        cancelAnimationFrame(resizeFrame);
        resizeFrame=requestAnimationFrame(()=>render());
    }).observe(viewport);
    render();
})();
