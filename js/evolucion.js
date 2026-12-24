/* Grafico acumulado de reclamos, llamadas al 911 y solicitudes a la linea 108.
   SVG inline, sin dependencias externas. Datos: data/logs.json */

const NS = 'http://www.w3.org/2000/svg';
const DAY = 86400000;
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const SERIES = [
    { key: 'reclamo', label: 'Reclamos ingresados', cls: 's1', unit: ['reclamo', 'reclamos'] },
    { key: '911', label: 'Llamadas al 911', cls: 's2', unit: ['llamada al 911', 'llamadas al 911'] },
    { key: '108', label: 'Solicitudes al 108', cls: 's3', unit: ['solicitud al 108', 'solicitudes al 108'] }
];

// Hitos anotados sobre el eje temporal
const MILESTONES = [
    { date: '17/5/2026', label: 'Carta formal ampliada' }
];

// Dimensiones del lienzo: se recalculan segun el ancho disponible para que
// el texto del grafico conserve su tamano real en pantallas chicas.
let W = 960, H = 440;
let M = { top: 34, right: 176, bottom: 56, left: 54 };
let PLOT_W = W - M.left - M.right;
let PLOT_H = H - M.top - M.bottom;
let NARROW = false;

let listeners = null;

function layout(svg) {
    const available = svg.parentElement.clientWidth || 960;
    W = Math.max(300, Math.min(960, Math.round(available)));
    NARROW = W < 640;
    H = NARROW ? Math.max(300, Math.min(400, Math.round(W * 0.9))) : 440;
    M = NARROW
        ? { top: 34, right: 46, bottom: 56, left: 34 }
        : { top: 34, right: 176, bottom: 56, left: 54 };
    PLOT_W = W - M.left - M.right;
    PLOT_H = H - M.top - M.bottom;
}

document.addEventListener('DOMContentLoaded', init);

function parseDate(s) {
    const [d, m, y] = s.split('/').map(Number);
    return new Date(y, m - 1, d);
}

function el(tag, attrs) {
    const node = document.createElementNS(NS, tag);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    return node;
}

function plural(n, [one, many]) {
    return `${n} ${n === 1 ? one : many}`;
}

async function init() {
    let logs;
    try {
        const res = await fetch(`data/logs.json?v=${Date.now()}`, { cache: 'no-store' });
        logs = await res.json();
    } catch (err) {
        console.error('Error cargando logs:', err);
        document.getElementById('chart-error').hidden = false;
        return;
    }

    const model = buildModel(logs);
    renderStats(logs, model);
    renderChart(model);
    renderMonthly(model);
    renderTable(model);

    // Redibuja cuando cambia el ancho (rotacion del telefono, resize)
    const svg = document.getElementById('chart');
    let lastWidth = svg.parentElement.clientWidth;
    let timer = null;
    window.addEventListener('resize', () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
            const width = svg.parentElement.clientWidth;
            if (width === lastWidth) return;
            lastWidth = width;
            renderChart(model);
            renderMonthly(model);
        }, 150);
    });
}

function buildModel(logs) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const events = logs.map(l => ({ t: parseDate(l.date).getTime(), type: l.type }));
    const t0 = Math.min(...events.map(e => e.t));
    const t1 = Math.max(today.getTime(), ...events.map(e => e.t));

    const series = SERIES.map(s => {
        const times = events.filter(e => e.type === s.key).map(e => e.t).sort((a, b) => a - b);
        const pts = [{ t: t0, v: 0 }];
        times.forEach((t, i) => pts.push({ t, v: i + 1 }));
        pts.push({ t: t1, v: times.length });
        return Object.assign({}, s, { times, pts, total: times.length });
    });

    // Multiplo de 20 para que las 4 divisiones del eje Y sean numeros enteros
    const yMax = Math.max(20, Math.ceil(Math.max(...series.map(s => s.total)) / 20) * 20);
    return { t0, t1, series, yMax, logs };
}

const x = (m, t) => M.left + ((t - m.t0) / (m.t1 - m.t0)) * PLOT_W;
const y = (m, v) => M.top + PLOT_H - (v / m.yMax) * PLOT_H;

// Cuantos eventos de la serie ocurrieron hasta el instante t (inclusive)
function valueAt(serie, t) {
    let n = 0;
    while (n < serie.times.length && serie.times[n] <= t) n++;
    return n;
}

function monthTicks(t0, t1) {
    const ticks = [];
    const d = new Date(t0);
    d.setDate(1);
    if (d.getTime() < t0) d.setMonth(d.getMonth() + 1);
    while (d.getTime() <= t1) {
        ticks.push({ t: d.getTime(), label: MONTHS[d.getMonth()], year: d.getFullYear(), month: d.getMonth() });
        d.setMonth(d.getMonth() + 1);
    }
    return ticks;
}

function renderStats(logs, m) {
    const reclamos = m.series[0].total;
    const llamadas = m.series[1].total;
    const dias = Math.round((m.t1 - m.t0) / DAY);
    const dbas = logs.filter(l => l.dba).map(l => l.dba);

    document.getElementById('hero-value').textContent = reclamos;
    const start = new Date(m.t0);
    document.getElementById('start-date').textContent =
        `${start.getDate()} de ${MONTHS_LONG[start.getMonth()]} de ${start.getFullYear()}`;
    document.getElementById('stat-911').textContent = llamadas;
    document.getElementById('stat-108').textContent = m.series[2].total;
    document.getElementById('stat-dias').textContent = dias;
    document.getElementById('stat-dba').textContent = dbas.length
        ? `${Math.max(...dbas)} dBA`
        : '—';
    document.getElementById('stat-dba-label').textContent = dbas.length === 1
        ? 'Pico registrado en 1 medición con decibelímetro'
        : `Pico registrado en ${dbas.length} mediciones con decibelímetro`;
}

function renderChart(m) {
    const svg = document.getElementById('chart');
    if (listeners) listeners.abort();
    listeners = new AbortController();
    svg.replaceChildren();
    document.getElementById('tooltip').hidden = true;
    layout(svg);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.classList.toggle('narrow', NARROW);

    const yTickStep = m.yMax / 4;

    // Grilla horizontal + ticks del eje Y
    for (let v = 0; v <= m.yMax; v += yTickStep) {
        const yy = y(m, v);
        svg.appendChild(el('line', {
            x1: M.left, x2: M.left + PLOT_W, y1: yy, y2: yy,
            class: v === 0 ? 'axis-rule' : 'grid-line'
        }));
        const t = el('text', { x: M.left - (NARROW ? 8 : 12), y: yy + 4, class: 'tick tick-y' });
        t.textContent = v;
        svg.appendChild(t);
    }

    // Ticks del eje X: una marca por mes; las etiquetas se espacian si no entran
    const ticks = monthTicks(m.t0, m.t1);
    const spacing = ticks.length > 1 ? x(m, ticks[1].t) - x(m, ticks[0].t) : PLOT_W;
    const step = Math.max(1, Math.ceil(34 / spacing));
    const janIdx = ticks.findIndex(tick => tick.month === 0);
    const anchor = janIdx === -1 ? 0 : janIdx;
    ticks.forEach((tick, i) => {
        const xx = x(m, tick.t);
        svg.appendChild(el('line', {
            x1: xx, x2: xx, y1: M.top + PLOT_H, y2: M.top + PLOT_H + 6, class: 'axis-rule'
        }));
        if ((i - anchor) % step !== 0) return;
        const t = el('text', { x: xx, y: M.top + PLOT_H + 22, class: 'tick tick-x' });
        t.textContent = tick.label;
        svg.appendChild(t);
        const firstWithRoom = i === 0 && (janIdx === -1 || janIdx * spacing >= 44);
        if (tick.month === 0 || firstWithRoom) {
            const yr = el('text', { x: xx, y: M.top + PLOT_H + 38, class: 'tick tick-x tick-year' });
            yr.textContent = tick.year;
            svg.appendChild(yr);
        }
    });

    // Hitos
    MILESTONES.forEach(ms => {
        const t = parseDate(ms.date).getTime();
        if (t < m.t0 || t > m.t1) return;
        const xx = x(m, t);
        svg.appendChild(el('line', {
            x1: xx, x2: xx, y1: M.top - 8, y2: M.top + PLOT_H, class: 'milestone-rule'
        }));
        // Si la etiqueta no entra a la derecha de la linea, va a la izquierda
        const fits = xx + 6 + ms.label.length * 6.5 <= W;
        const label = el('text', {
            x: fits ? xx + 6 : xx - 6, y: M.top - 14, class: 'milestone-label',
            'text-anchor': fits ? 'start' : 'end'
        });
        label.textContent = ms.label;
        svg.appendChild(label);
    });

    // Series: linea escalonada (el valor cambia el dia del evento y se mantiene)
    m.series.forEach(s => {
        let d = `M ${x(m, s.pts[0].t).toFixed(2)} ${y(m, s.pts[0].v).toFixed(2)}`;
        for (let i = 1; i < s.pts.length; i++) {
            d += ` H ${x(m, s.pts[i].t).toFixed(2)} V ${y(m, s.pts[i].v).toFixed(2)}`;
        }
        svg.appendChild(el('path', { d, class: `serie-line ${s.cls}` }));

        const last = s.pts[s.pts.length - 1];
        const ex = x(m, last.t), ey = y(m, last.v);
        svg.appendChild(el('circle', { cx: ex, cy: ey, r: 4.5, class: `serie-dot ${s.cls}` }));

        // Etiqueta directa en el extremo
        // (en pantallas angostas solo el valor: el nombre queda en la leyenda)
        const val = el('text', { x: ex + (NARROW ? 10 : 16), y: ey + (NARROW ? 6 : 1), class: `end-value ${s.cls}-text` });
        val.textContent = s.total;
        svg.appendChild(val);
        if (!NARROW) {
            const lbl = el('text', { x: ex + 16, y: ey + 18, class: 'end-label' });
            lbl.textContent = s.label;
            svg.appendChild(lbl);
        }
    });

    buildLegend();
    attachHover(svg, m);
}

function buildLegend() {
    const legend = document.getElementById('legend');
    legend.replaceChildren();
    SERIES.forEach(s => {
        const item = document.createElement('span');
        item.className = 'legend-item';
        const key = document.createElementNS(NS, 'svg');
        key.setAttribute('width', '18');
        key.setAttribute('height', '10');
        key.setAttribute('aria-hidden', 'true');
        key.appendChild(el('line', { x1: 1, x2: 17, y1: 5, y2: 5, class: `serie-line ${s.cls}` }));
        item.appendChild(key);
        const text = document.createElement('span');
        text.textContent = s.label;
        item.appendChild(text);
        legend.appendChild(item);
    });
}

function attachHover(svg, m) {
    const crosshair = el('line', {
        y1: M.top - 8, y2: M.top + PLOT_H, class: 'crosshair', visibility: 'hidden'
    });
    svg.appendChild(crosshair);

    const dots = m.series.map(s => {
        const c = el('circle', { r: 5, class: `hover-dot ${s.cls}`, visibility: 'hidden' });
        svg.appendChild(c);
        return c;
    });

    const hit = el('rect', {
        x: M.left, y: M.top, width: PLOT_W, height: PLOT_H,
        fill: 'transparent', class: 'hit-area'
    });
    svg.appendChild(hit);

    const tooltip = document.getElementById('tooltip');
    let cursorT = m.t1;

    function show(t) {
        cursorT = Math.min(m.t1, Math.max(m.t0, t));
        const xx = x(m, cursorT);
        crosshair.setAttribute('x1', xx);
        crosshair.setAttribute('x2', xx);
        crosshair.setAttribute('visibility', 'visible');

        const values = m.series.map(s => valueAt(s, cursorT));
        m.series.forEach((s, i) => {
            dots[i].setAttribute('cx', xx);
            dots[i].setAttribute('cy', y(m, values[i]));
            dots[i].setAttribute('visibility', 'visible');
        });

        const d = new Date(cursorT);
        tooltip.replaceChildren();
        const head = document.createElement('div');
        head.className = 'tt-date';
        head.textContent = `${d.getDate()} de ${MONTHS_LONG[d.getMonth()]} de ${d.getFullYear()}`;
        tooltip.appendChild(head);
        m.series.forEach((s, i) => {
            const row = document.createElement('div');
            row.className = 'tt-row';
            const key = document.createElementNS(NS, 'svg');
            key.setAttribute('width', '14');
            key.setAttribute('height', '10');
            key.setAttribute('aria-hidden', 'true');
            key.appendChild(el('line', { x1: 1, x2: 13, y1: 5, y2: 5, class: `serie-line ${s.cls}` }));
            row.appendChild(key);
            const val = document.createElement('strong');
            val.textContent = values[i];
            row.appendChild(val);
            const name = document.createElement('span');
            name.textContent = values[i] === 1 ? s.unit[0] : s.unit[1];
            row.appendChild(name);
            tooltip.appendChild(row);
        });

        const rect = svg.getBoundingClientRect();
        const px = (xx / W) * rect.width;
        tooltip.hidden = false;
        // A la derecha del cursor si entra; si no, a la izquierda. Nunca fuera del grafico.
        const width = tooltip.offsetWidth;
        let left = px + 12;
        if (left + width > rect.width) left = px - 12 - width;
        left = Math.max(0, Math.min(rect.width - width, left));
        tooltip.style.left = `${left}px`;
        tooltip.setAttribute('aria-hidden', 'false');
    }

    function hide() {
        crosshair.setAttribute('visibility', 'hidden');
        dots.forEach(d => d.setAttribute('visibility', 'hidden'));
        tooltip.hidden = true;
        tooltip.setAttribute('aria-hidden', 'true');
    }

    function tFromEvent(ev) {
        const rect = svg.getBoundingClientRect();
        const ratio = (ev.clientX - rect.left) / rect.width;
        const svgX = ratio * W;
        return m.t0 + ((svgX - M.left) / PLOT_W) * (m.t1 - m.t0);
    }

    const signal = listeners.signal;
    hit.addEventListener('pointermove', ev => show(tFromEvent(ev)));
    hit.addEventListener('pointerdown', ev => show(tFromEvent(ev)));
    // En tactil el detalle queda visible al levantar el dedo; se cierra tocando afuera
    hit.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') hide(); });
    document.addEventListener('pointerdown', ev => { if (!svg.contains(ev.target)) hide(); }, { signal });

    // Mismo detalle por teclado que por hover
    svg.addEventListener('focus', () => show(cursorT), { signal });
    svg.addEventListener('blur', hide, { signal });
    svg.addEventListener('keydown', ev => {
        const step = (ev.shiftKey ? 7 : 1) * DAY;
        if (ev.key === 'ArrowRight') { show(cursorT + step); ev.preventDefault(); }
        else if (ev.key === 'ArrowLeft') { show(cursorT - step); ev.preventDefault(); }
        else if (ev.key === 'Home') { show(m.t0); ev.preventDefault(); }
        else if (ev.key === 'End') { show(m.t1); ev.preventDefault(); }
        else if (ev.key === 'Escape') hide();
    }, { signal });
}

function renderTable(m) {
    const tbody = document.getElementById('evolucion-body');
    const buckets = new Map();

    m.series.forEach((s, si) => {
        s.times.forEach(t => {
            const d = new Date(t);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            if (!buckets.has(key)) buckets.set(key, { key, d: new Date(d.getFullYear(), d.getMonth(), 1), n: m.series.map(() => 0) });
            buckets.get(key).n[si]++;
        });
    });

    const rows = [...buckets.values()].sort((a, b) => a.d - b.d);
    const acc = m.series.map(() => 0);
    rows.forEach(r => {
        const tr = document.createElement('tr');
        const cells = [`${MONTHS_LONG[r.d.getMonth()]} ${r.d.getFullYear()}`];
        r.n.forEach((n, i) => {
            acc[i] += n;
            cells.push(n || '—', acc[i]);
        });
        cells.forEach((c, i) => {
            const td = document.createElement('td');
            td.textContent = c;
            if (i > 0) td.className = 'num';
            tr.appendChild(td);
        });
        tbody.appendChild(tr);
    });
}

// Barras: reclamos ingresados en cada mes (incluye los meses sin reclamos)
function renderMonthly(m) {
    const svg = document.getElementById('chart-monthly');
    if (!svg) return;
    svg.replaceChildren();

    const available = svg.parentElement.clientWidth || 960;
    const w = Math.max(300, Math.min(960, Math.round(available)));
    const narrow = w < 640;
    const h = narrow ? 250 : 300;
    const mg = { top: 26, right: 8, bottom: 46, left: narrow ? 30 : 54 };
    const pw = w - mg.left - mg.right;
    const ph = h - mg.top - mg.bottom;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

    const months = [];
    const cursor = new Date(m.t0);
    cursor.setDate(1);
    while (cursor.getTime() <= m.t1) {
        months.push({ year: cursor.getFullYear(), month: cursor.getMonth(), n: 0 });
        cursor.setMonth(cursor.getMonth() + 1);
    }
    m.series[0].times.forEach(t => {
        const d = new Date(t);
        months[(d.getFullYear() - months[0].year) * 12 + d.getMonth() - months[0].month].n++;
    });

    const yMax = Math.max(4, Math.ceil(Math.max(...months.map(mo => mo.n)) / 4) * 4);
    const yy = v => mg.top + ph - (v / yMax) * ph;

    for (let v = 0; v <= yMax; v += yMax / 4) {
        svg.appendChild(el('line', {
            x1: mg.left, x2: mg.left + pw, y1: yy(v), y2: yy(v),
            class: v === 0 ? 'axis-rule' : 'grid-line'
        }));
        const t = el('text', { x: mg.left - (narrow ? 8 : 12), y: yy(v) + 4, class: 'tick tick-y' });
        t.textContent = v;
        svg.appendChild(t);
    }

    const band = pw / months.length;
    const barW = Math.min(48, band * 0.72);
    const step = Math.max(1, Math.ceil(34 / band));
    const janIdx = months.findIndex(mo => mo.month === 0);
    const anchor = janIdx === -1 ? 0 : janIdx;

    months.forEach((mo, i) => {
        const cx = mg.left + band * (i + 0.5);
        if (mo.n > 0) {
            const bar = el('rect', {
                x: cx - barW / 2, y: yy(mo.n), width: barW, height: yy(0) - yy(mo.n), rx: 2,
                class: i === months.length - 1 ? 'bar current' : 'bar'
            });
            const title = document.createElementNS(NS, 'title');
            title.textContent = `${MONTHS_LONG[mo.month]} de ${mo.year}: ${plural(mo.n, ['reclamo', 'reclamos'])}`;
            bar.appendChild(title);
            svg.appendChild(bar);
        }
        const val = el('text', { x: cx, y: yy(mo.n) - 6, class: 'bar-value' });
        val.textContent = mo.n;
        svg.appendChild(val);

        if ((i - anchor) % step !== 0) return;
        const label = el('text', { x: cx, y: mg.top + ph + 20, class: 'tick tick-x' });
        label.textContent = MONTHS[mo.month];
        svg.appendChild(label);
        if (mo.month === 0 || (i === 0 && (janIdx === -1 || janIdx * band >= 44))) {
            const yr = el('text', { x: cx, y: mg.top + ph + 36, class: 'tick tick-x tick-year' });
            yr.textContent = mo.year;
            svg.appendChild(yr);
        }
    });
}
