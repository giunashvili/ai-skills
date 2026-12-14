(() => {
    'use strict';
    const byId = id => document.getElementById(id);
    const report = JSON.parse(byId('report-data').textContent);
    const viewport = byId('viewport');
    const nodesLayer = byId('nodes');
    const edgeLayer = byId('edges');
    const dialog = byId('detail');
    const camera = new VisionCamera({viewport, world: byId('world')});
    const names = {models: 'Model', database: 'Table', flow: 'Step', relationships: 'Entity'};
    const icons = {
        models: 'm12 2 9 5v10l-9 5-9-5V7zm0 10 9-5m-9 5L3 7m9 5v10',
        database: 'M3 6c0-5 18-5 18 0s-18 5-18 0zm0 0v12c0 5 18 5 18 0V6M3 12c0 5 18 5 18 0',
        flow: 'M3 4h7v6H3zm11 10h7v6h-7zM6 10v5a2 2 0 0 0 2 2h6',
        relationships: 'M8 6h7m-7 1 8 9M3 3h5v6H3zm13 0h5v6h-5zm0 12h5v6h-5z'
    };
    const savedCamera = new Map();
    let view;
    let nodes;
    let edges;

    function element(tag, className, text) {
        const item = document.createElement(tag);
        if (className) item.className = className;
        if (text != null) item.textContent = text;
        return item;
    }
    function svg(tag, attrs) {
        const item = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const [key, value] of Object.entries(attrs)) item.setAttribute(key, value);
        return item;
    }
    function action(label, onClick, className) {
        const button = element('button', className, label);
        button.type = 'button';
        button.addEventListener('click', onClick);
        return button;
    }
    const enumTip = element('div', 'graph-enum-tip');
    enumTip.id = 'vision-enum-values';
    enumTip.setAttribute('role', 'tooltip');
    enumTip.hidden = true;
    let enumAnchor, enumPinned = false, hideTimer;
    const enumLayout = new MutationObserver(positionEnum);
    function closeEnum() {
        clearTimeout(hideTimer);
        enumLayout.disconnect();
        if (enumAnchor) enumAnchor.removeAttribute('aria-describedby');
        enumAnchor = null;
        enumPinned = false;
        enumTip.hidden = true;
    }
    function positionEnum() {
        if (!enumAnchor) return;
        const box = enumAnchor.getBoundingClientRect();
        const pad = 8;
        const above = box.top - pad, below = innerHeight - box.bottom - pad;
        if (!enumAnchor.isConnected || box.bottom < 0 || box.top > innerHeight || box.right < 0 || box.left > innerWidth) {
            closeEnum();
            return;
        }
        const available = Math.max(above, below);
        enumTip.style.maxHeight = Math.min(300, Math.max(40, available)) + 'px';
        const left = Math.max(pad, Math.min(box.left, innerWidth - enumTip.offsetWidth - pad));
        const top = below >= enumTip.offsetHeight + 3 || below >= above ? box.bottom + 3 : box.top - enumTip.offsetHeight - 3;
        enumTip.style.left = left + 'px';
        enumTip.style.top = Math.max(pad, Math.min(top, innerHeight - enumTip.offsetHeight - pad)) + 'px';
    }
    function openEnum(button, field) {
        clearTimeout(hideTimer);
        if (enumAnchor === button) return;
        closeEnum();
        enumAnchor = button;
        const values = element('ul');
        for (const value of field.enumValues) {
            const item = element('li');
            const literal = element('code', '', value);
            if (!value || value.trim() !== value) {
                literal.classList.add('quoted-literal');
                literal.setAttribute('aria-label', JSON.stringify(value));
            }
            item.append(literal);
            values.append(item);
        }
        enumTip.replaceChildren(element('strong', '', 'Allowed values'), values);
        (button.closest('dialog') || document.body).append(enumTip);
        enumTip.hidden = false;
        enumTip.scrollTop = 0;
        button.setAttribute('aria-describedby', enumTip.id);
        enumLayout.observe(byId('world'), {attributes:true, attributeFilter:['style']});
        positionEnum();
    }
    function leaveEnum() {
        clearTimeout(hideTimer);
        if (!enumPinned && !enumAnchor?.matches(':focus-visible')) hideTimer = setTimeout(closeEnum, 130);
    }
    function bindEnum(button, field, hoverArea = button) {
        button.classList.add('graph-enum');
        button.setAttribute('aria-label', field.name + ', show allowed values');
        hoverArea.addEventListener('pointerenter', event => {
            if (event.pointerType !== 'touch') openEnum(button, field);
        });
        hoverArea.addEventListener('pointerleave', leaveEnum);
        button.addEventListener('focus', () => { if (button.matches(':focus-visible')) openEnum(button, field); });
        button.addEventListener('blur', () => { if (enumAnchor === button) closeEnum(); });
        button.addEventListener('click', () => {
            if (enumAnchor === button && enumPinned) closeEnum();
            else { openEnum(button, field); enumPinned = true; }
        });
        button.addEventListener('keydown', event => {
            if (enumAnchor !== button || enumTip.scrollHeight <= enumTip.clientHeight) return;
            const distance = {ArrowUp:-24, ArrowDown:24, PageUp:-enumTip.clientHeight, PageDown:enumTip.clientHeight}[event.key];
            if (!distance) return;
            event.preventDefault();
            event.stopPropagation();
            enumTip.scrollTop += distance;
        });
    }
    enumTip.addEventListener('pointerenter', () => clearTimeout(hideTimer));
    enumTip.addEventListener('pointerleave', leaveEnum);
    document.addEventListener('pointerdown', event => {
        if (enumAnchor && !enumAnchor.contains(event.target) && !enumTip.contains(event.target)) closeEnum();
    }, true);
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && enumAnchor) {
            event.preventDefault();
            event.stopPropagation();
            closeEnum();
        }
    }, true);
    window.addEventListener('resize', positionEnum);
    document.addEventListener('scroll', event => { if (event.target !== enumTip) positionEnum(); }, true);
    dialog.addEventListener('close', closeEnum);
    function icon() {
        const symbol = svg('svg', {viewBox:'0 0 24 24', 'aria-hidden':true, fill:'none', stroke:'currentColor', 'stroke-width':1.5, 'stroke-linejoin':'round'});
        symbol.append(svg('path', {d:icons[view.type]}));
        return symbol;
    }
    function section(title, value) {
        if (value == null || value === '' || (Array.isArray(value) && !value.length)) return;
        const part = element('section');
        part.append(element('h3', '', title));
        if (Array.isArray(value)) {
            const list = element('ul');
            value.forEach(entry => list.append(element('li', '', entry)));
            part.append(list);
        } else {
            part.append(value instanceof Element ? value : element('p', '', value));
        }
        byId('detail-content').append(part);
    }
    function showDetails(kind, title, fill) {
        closeEnum();
        byId('detail-kind').textContent = kind;
        byId('detail-title').textContent = title;
        byId('detail-state').hidden = true;
        byId('detail-content').replaceChildren();
        fill();
        if (!dialog.open) dialog.showModal();
        byId('close-detail').focus({preventScroll: true});
    }
    function properties(fields) {
        const table = element('table','graph-table');
        const headings = element('tr');
        for (const label of ['Field', 'Type', 'Keys', 'Nullable']) headings.append(element('th','',label));
        table.createTHead().append(headings);
        const body = table.createTBody();
        for (const field of fields) {
            const row = body.insertRow();
            const nullable = field.nullable == null ? '—' : field.nullable ? 'Yes' : 'No';
            row.insertCell().textContent = field.name;
            const typeCell = row.insertCell();
            if (field.enumValues?.length) {
                const button = element('button', '', field.type || 'ENUM');
                button.type = 'button';
                typeCell.append(button);
                bindEnum(button, field, row);
            } else typeCell.textContent = field.type || '—';
            row.insertCell().textContent = field.keys?.join(', ') || '—';
            row.insertCell().textContent = nullable;
        }
        return table;
    }
    function showNode(node) {
        showDetails(node.kind || names[view.type], node.label, () => {
            section('Summary', node.summary);
            if (node.fields?.length) section('Fields', properties(node.fields));
            if (view.type === 'database' && node.exampleRecord) {
                const example = element('div', 'graph-example');
                example.append(element('p', 'graph-example-note', 'Illustrative sample values for the displayed columns.'));
                example.append(element('pre', '', JSON.stringify(node.exampleRecord, null, 2)));
                section('Example record', example);
            }
            if (node.incident.length) {
                const connections = element('div', 'graph-related');
                for (const edge of node.incident) {
                    connections.append(action(edge.source.label + ' → ' + edge.target.label + ' · ' + edge.label,
                        () => showEdge(edge, node)));
                }
                section('Connections', connections);
            }
            section('Evidence', node.evidence);
        });
    }
    function showEdge(edge, origin) {
        showDetails('Relationship', edge.label, () => {
            section('From', edge.source.label);
            section('To', edge.target.label);
            section('Cardinality', edge.cardinality);
            if (edge.columns?.length) {
                section('Column mapping', edge.columns.map((col,i) =>
                    edge.source.label + '.' + col + ' → ' + edge.target.label + '.' + edge.references[i]));
            }
            section('On delete', edge.onDelete);
            section('On update', edge.onUpdate);
            section('Evidence', edge.evidence);
            if (origin) byId('detail-content').append(action('Back to ' + origin.label, () => showNode(origin), 'graph-back'));
        });
    }
    function focusInView(button, getBox) {
        button.addEventListener('focus', () => {
            if (!button.matches(':focus-visible')) return;
            const box = getBox();
            if (box) camera.reveal(box, box);
        });
    }
    function highlight(edge, active) {
        edge.labelButton.classList.toggle('is-active', active);
        edge.line.classList.toggle('is-active', active);
    }
    function makeCard(node) {
        const hasEnums = node.fields?.some(field => field.enumValues?.length);
        const open = action('', () => showNode(node), hasEnums ? 'graph-open' : 'node graph-card');
        const card = hasEnums ? element('article', 'node graph-card graph-enum-card') : open;
        if (hasEnums) card.append(open);
        card.dataset.nodeId = node.id;
        const inner = element('span', 'node-main');
        const heading = element('span', 'node-head');
        heading.append(icon(), element('span', 'kind', node.kind || names[view.type]));
        inner.append(heading, element('span', 'node-name', node.label));
        if (node.summary) inner.append(element('span', 'description', node.summary));
        node.rows = new Map();
        if (node.fields?.length) {
            const fields = element('span', 'graph-fields');
            const important = node.fields.filter(field => field.keys?.length);
            const enums = node.fields.filter(field => field.enumValues?.length);
            const picked = new Set([...new Set([...important, ...enums, ...node.fields])].slice(0, 8));
            for (const field of node.fields.filter(field => picked.has(field))) {
                const row = element(field.enumValues?.length ? 'button' : 'span', 'graph-field');
                row.append(element('span', 'graph-field-name', field.name));
                if (field.type || field.enumValues?.length) row.append(element('span', 'graph-field-type', field.type || 'ENUM'));
                if (field.enumValues?.length) {
                    row.type = 'button';
                    focusInView(row, () => node);
                    bindEnum(row, field);
                }
                if (field.keys?.length) row.append(element('span', 'graph-keys', field.keys.join(' · ')));
                node.rows.set(field.name, row);
                fields.append(row);
            }
            if (picked.size < node.fields.length) fields.append(element('span', 'graph-overflow', '+' + (node.fields.length - picked.size) + ' more fields'));
            inner.append(fields);
        }
        card.append(inner);
        open.setAttribute('aria-label', (node.kind || names[view.type]) + ' ' + node.label + ', view details');
        focusInView(open, () => node);
        card.addEventListener('pointerenter', () => node.incident.forEach(edge => highlight(edge, true)));
        card.addEventListener('pointerleave', () => node.incident.forEach(edge => highlight(edge, false)));
        nodesLayer.append(card);
        node.card = card;
        node.width = card.offsetWidth;
        node.height = card.offsetHeight;
    }
    function makeEdge(edge) {
        const group = svg('g', {});
        edge.line = svg('path', {class:'graph-link', 'marker-end':'url(#vision-arrow)'});
        edge.hit = svg('path', {class:'graph-hit'});
        group.append(edge.line, edge.hit);
        edgeLayer.append(group);
        const button = action('', () => showEdge(edge), 'graph-edge');
        button.append(element('span', '', edge.label));
        if (edge.columns?.length) {
            edge.columns.slice(0, 3).forEach((name, i) => {
                button.append(element('span', 'edge-meta column-pair', name + ' → ' + edge.references[i]));
            });
            if (edge.columns.length > 3) button.append(element('span', 'edge-meta', '+' + (edge.columns.length - 3) + ' more'));
        }
        if (edge.cardinality) button.append(element('span', 'edge-meta', edge.cardinality));
        button.setAttribute('aria-label', edge.source.label + ' → ' + edge.target.label + ', ' + edge.label);
        button.title = button.getAttribute('aria-label');
        edge.hit.addEventListener('click', () => showEdge(edge));
        for (const item of [edge.hit, button]) {
            item.addEventListener('pointerenter', () => highlight(edge, true));
            item.addEventListener('pointerleave', () => highlight(edge, false));
        }
        focusInView(button, () => edge.box);
        edge.labelButton = button;
        nodesLayer.append(button);
    }
    function components() {
        const done = new Set();
        const result = [];
        for (const node of nodes.values()) {
            if (done.has(node)) continue;
            const group = [node];
            done.add(node);
            for (let i = 0; i < group.length; i++) {
                for (const edge of group[i].incident) {
                    const other = edge.source === group[i] ? edge.target : edge.source;
                    if (!done.has(other)) { done.add(other); group.push(other); }
                }
            }
            result.push(group);
        }
        return result;
    }
    function layers(group) {
        const pending = new Map();
        const ordered = [];
        const visited = new Set();
        const starts = [...group].sort((a,b) => a.incoming - b.incoming);
        for (const start of starts) {
            if (visited.has(start)) continue;
            const stack = [start];
            visited.add(start);
            while (stack.length) {
                const node = stack[stack.length-1];
                const i = pending.get(node) || 0;
                const edge = node.outgoing[i];
                if (!edge) { ordered.push(stack.pop()); continue; }
                pending.set(node, i+1);
                if (!visited.has(edge.target)) { stack.push(edge.target); visited.add(edge.target); }
            }
        }
        ordered.reverse();
        ordered.forEach((node,i) => { node.order=i; node.depth=0; });
        for (const node of ordered) {
            for (const edge of node.outgoing) {
                if (edge.target.order > node.order) edge.target.depth = Math.max(edge.target.depth, node.depth+1);
            }
        }
        const columns = [];
        for (const node of group) (columns[node.depth] ||= []).push(node);
        return columns;
    }
    function layout() {
        const gapX = 206, gapY = 60;
        let top = 0;
        const boxes = [];
        const labels = [];
        for (const group of components()) {
            const columns = layers(group);
            const indirect = group.flatMap(node => node.outgoing).filter(edge =>
                edge.target !== edge.source && edge.target.depth !== edge.source.depth + 1);
            const laneHeight = 62;
            const cardTop = top + (indirect.length ? indirect.length * laneHeight + 12 : 0);
            const columnHeights = columns.map(column => column.reduce((h,n) => h+n.height, 0) + (column.length-1)*gapY);
            const height = Math.max(...columnHeights);
            let x = 0;
            for (const [depth,column] of columns.entries()) {
                let y = cardTop + (height - columnHeights[depth])/2;
                for (const node of column) {
                    node.x = x;
                    node.y = y;
                    node.card.style.transform = 'translate(' + x + 'px,' + y + 'px)';
                    y += node.height + gapY;
                    boxes.push(node);
                }
                x += column[0].width + gapX;
            }
            const lanes = new Map(indirect.map((edge,i) => [edge, cardTop - 35 - i*laneHeight]));
            for (const node of group) {
                for (const edge of node.outgoing) draw(edge, lanes.get(edge), labels, boxes);
            }
            top = Math.max(top, cardTop+height, ...labels.map(box => box.y + box.height)) + 90;
        }
        if (!boxes.length) return {x:0,y:0,width:1,height:1};
        let left=Infinity, right=-Infinity, upper=Infinity, bottom=-Infinity;
        for (const box of boxes) {
            left=Math.min(left,box.x); right=Math.max(right,box.x+box.width);
            upper=Math.min(upper,box.y); bottom=Math.max(bottom,box.y+box.height);
        }
        return {x:left-10, y:upper-10, width:right-left+20, height:bottom-upper+20};
    }
    function portY(node, field) {
        const row = node.rows.get(field);
        return node.y + (row ? row.offsetTop + row.offsetHeight/2 : node.height/2);
    }
    function labelBox(edge, x, y, labels) {
        const width = edge.labelButton.offsetWidth, height = edge.labelButton.offsetHeight;
        let box = {x: x-width/2, y: y-height/2, width, height};
        const collision = other => box.x < other.x+other.width+5 && box.x+width+5 > other.x &&
            box.y < other.y+other.height+6 && box.y+height+6 > other.y;
        while (labels.some(collision)) box.y += height+8;
        labels.push(box);
        return box;
    }
    function draw(edge, lane, labels, boxes) {
        const {source, target} = edge;
        const sx = source.x + source.width;
        const sy = portY(source, edge.columns?.[0]);
        const tx = target.x;
        const ty = portY(target, edge.references?.[0]);
        let path, x, y;
        if (source === target) {
            x = sx+85; y = source.y+source.height/2;
            edge.box = labelBox(edge,x,y,labels);
            y = edge.box.y + edge.box.height/2;
            const a = source.y + source.height*.28, b = source.y + source.height*.72;
            path = 'M '+sx+' '+a+' C '+x+' '+a+' '+x+' '+(y-16)+' '+x+' '+y+
                ' S '+x+' '+b+' '+(sx+2)+' '+b;
        } else if (lane != null) {
            const out = sx+22, into = tx-22;
            x=(out+into)/2; y=lane;
            edge.box = labelBox(edge,x,y,labels);
            y=edge.box.y+edge.box.height/2;
            path = 'M '+sx+' '+sy+' Q '+out+' '+sy+' '+out+' '+(sy-12)+' V '+(y+12)+
                ' Q '+out+' '+y+' '+(out+Math.sign(into-out)*12)+' '+y+
                ' H '+(into-Math.sign(into-out)*12)+' Q '+into+' '+y+' '+into+' '+(y+12)+
                ' V '+(ty-12)+' Q '+into+' '+ty+' '+(tx-2)+' '+ty;
            boxes.push({x:Math.min(out,into),y,width:Math.abs(out-into),height:Math.max(sy,ty)-y});
        } else {
            x=(sx+tx)/2; y=(sy+ty)/2;
            edge.box = labelBox(edge,x,y,labels);
            y=edge.box.y+edge.box.height/2;
            const control=(tx-sx)*.26;
            path='M '+sx+' '+sy+' C '+(sx+control)+' '+sy+' '+(x-control)+' '+y+' '+x+' '+y+
                ' S '+(tx-control)+' '+ty+' '+(tx-2)+' '+ty;
        }
        const box = edge.box;
        boxes.push(box);
        edge.labelButton.style.left=(box.x+box.width/2)+'px';
        edge.labelButton.style.top=(box.y+box.height/2)+'px';
        edge.line.setAttribute('d',path);
        edge.hit.setAttribute('d',path);
    }
    const empty = element('p','graph-empty','No entities in this view.');
    viewport.append(empty);
    const navigation = element('nav','graph-views');
    navigation.setAttribute('aria-label','Diagram views');
    const switches = new Map();
    if (report.views.length > 1) {
        for (const item of report.views) {
            const button = action(item.title, () => select(item));
            switches.set(item.id,button);
            navigation.append(button);
        }
        byId('overview').before(navigation);
    }
    function select(next) {
        if (view === next) return;
        closeEnum();
        if (view) savedCamera.set(view.id, {
            x:camera.x, y:camera.y, scale:camera.scale, width:viewport.clientWidth, height:viewport.clientHeight
        });
        view = next;
        for (const [id, button] of switches) button.setAttribute('aria-pressed', String(id === view.id));
        viewport.dataset.theme = view.type;
        viewport.setAttribute('aria-label', view.title);
        empty.hidden = view.nodes.length > 0;
        nodesLayer.replaceChildren();
        edgeLayer.replaceChildren();
        const marker = svg('marker',{id:'vision-arrow',viewBox:'0 0 8 8',refX:7,refY:4,markerWidth:6,markerHeight:6,orient:'auto'});
        marker.append(svg('path',{d:'M0 0 8 4 0 8z', fill:'var(--diagram-accent)'}));
        const defs = svg('defs', {});
        defs.append(marker);
        edgeLayer.append(defs);
        nodes = new Map(view.nodes.map(data => [data.id,{...data,incident:[],outgoing:[],incoming:0}]));
        edges = view.edges.map(data => {
            const source = nodes.get(data.from), target = nodes.get(data.to);
            const edge = {...data,source,target};
            source.outgoing.push(edge);
            source.incident.push(edge);
            target.incoming++;
            if (source !== target) target.incident.push(edge);
            return edge;
        });
        nodes.forEach(makeCard);
        edges.forEach(makeEdge);
        const bounds = layout();
        const fitOptions = {padding:viewport.clientWidth < 600 ? 12 : 30, maxScale:1.08};
        camera.setBounds(bounds,fitOptions);
        const saved = savedCamera.get(view.id);
        if (saved && saved.width === viewport.clientWidth && saved.height === viewport.clientHeight) camera.paint(saved.x,saved.y,saved.scale);
        else camera.reset();
    }
    document.title = report.title + ' · Vision';
    byId('context').hidden = false;
    byId('repo').textContent = report.application || report.title;
    byId('repo').title = byId('repo').textContent;
    byId('range').hidden = !report.application || report.application === report.title;
    byId('range').textContent = report.title;
    byId('range').title = report.title;
    byId('instructions').textContent = 'Select an entity or a connection for details. Drag or use arrow keys to pan. Scroll or pinch to zoom. Press 0 to fit the diagram.';
    if (report.scopeNote) {
        byId('scope-note').querySelector('span').textContent = report.scopeNote;
        byId('scope-note').hidden = false;
    }
    byId('overview').addEventListener('click', () => showDetails('Diagram', report.title, () => {
        section('Application',report.application);
        section('Summary',report.summary);
        section('Views', report.views.map(item => item.title));
        section('Scope',report.scopeNote);
    }));
    byId('close-detail').addEventListener('click', () => dialog.close());
    byId('plus').addEventListener('click', () => camera.zoomBy(1.25));
    byId('minus').addEventListener('click', () => camera.zoomBy(.8));
    byId('fit').addEventListener('click', () => camera.reset(true));
    viewport.addEventListener('visionzoom', event => { byId('zoom-level').value = Math.round(event.detail*100)+'%'; });
    let resizeFrame = 0;
    new ResizeObserver(() => {
        cancelAnimationFrame(resizeFrame);
        resizeFrame = requestAnimationFrame(() => camera.reset());
    }).observe(viewport);
    select(report.views[0]);
})();
