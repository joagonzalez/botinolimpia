document.addEventListener('DOMContentLoaded', () => {
    loadLogs();
    loadGallery();
    setupShareLinks();
});

function setupShareLinks() {
    const url = 'https://botinolimpia.joagonzalez.dev/';
    const text = 'La bitácora de la desidia: cada reclamo por residuos y ruido en Palermo, con su número de trámite.';
    const x = document.getElementById('share-x');
    if (x) x.href = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}&via=BotiNoLimpiaBA`;
    const wa = document.getElementById('share-wa');
    if (wa) wa.href = `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;
}

const MONTHS_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function parseDate(s) {
    const [d, m, y] = s.split('/').map(Number);
    return new Date(y, m - 1, d);
}

// La fecha de inicio es la del primer registro de la bitacora: la misma que
// usa la pagina de evolucion, para que las cifras coincidan en todo el sitio.
function updateElapsedTime(startDate) {
    const now = new Date();

    let months = (now.getFullYear() - startDate.getFullYear()) * 12 + (now.getMonth() - startDate.getMonth());
    let days = now.getDate() - startDate.getDate();
    if (days < 0) {
        months--;
        days += new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    }

    const parts = [];
    if (months > 0) parts.push(`${months} ${months === 1 ? 'mes' : 'meses'}`);
    if (days > 0 || parts.length === 0) parts.push(`${days} ${days === 1 ? 'día' : 'días'}`);

    const el = document.getElementById('elapsed-time');
    if (el) el.textContent = parts.join(' y ');

    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const elDays = document.getElementById('kpi-days');
    if (elDays) elDays.textContent = Math.round((today - startDate) / 86400000);

    const label = `${startDate.getDate()} de ${MONTHS_LONG[startDate.getMonth()]} de ${startDate.getFullYear()}`;
    document.querySelectorAll('.start-date').forEach(node => { node.textContent = label; });
}

function updateClaimCount(logs) {
    const startDate = new Date(Math.min(...logs.map(log => parseDate(log.date))));
    updateElapsedTime(startDate);

    const claims = logs.filter(log => {
        if (log.type === '911' || log.type === '108') return false;
        return log.ticket && log.ticket !== 'N/A';
    }).length;

    const calls = logs.filter(log => log.type === '911').length;
    const calls108 = logs.filter(log => log.type === '108').length;

    const elClaims = document.getElementById('claim-count');
    if (elClaims) elClaims.textContent = claims;

    const elCalls = document.getElementById('calls-911-count');
    if (elCalls) elCalls.textContent = calls;

    const el108 = document.getElementById('calls-108-count');
    if (el108) el108.textContent = calls108 === 1 ? '1 solicitud' : `${calls108} solicitudes`;

    const kpis = { 'kpi-claims': claims, 'kpi-911': calls, 'kpi-108': calls108 };
    for (const id in kpis) {
        const node = document.getElementById(id);
        if (node) node.textContent = kpis[id];
    }
}

const TYPE_BADGES = {
    reclamo: ['Reclamo', 'badge-outline'],
    '911': ['Llamada 911', 'badge-alert'],
    '108': ['Línea 108', 'badge-social'],
    video: ['Video', 'badge-outline']
};

const FILTERS = [
    { key: 'all', label: 'Todos' },
    { key: 'reclamo', label: 'Reclamos' },
    { key: '911', label: 'Llamadas 911' },
    { key: '108', label: 'Línea 108' },
    { key: 'video', label: 'Videos' }
];

function badge(text, cls) {
    const span = document.createElement('span');
    span.className = `badge ${cls}`;
    span.textContent = text;
    return span;
}

function emptyCell(td) {
    td.dataset.empty = '';
    const span = document.createElement('span');
    span.className = 'empty';
    span.textContent = '—';
    td.appendChild(span);
}

// "17/5/2026" -> "17/05/2026"
function formatDate(s) {
    return s.split('/').map((part, i) => (i < 2 ? part.padStart(2, '0') : part)).join('/');
}

// El estado del tramite viene al final de la descripcion: "... Estado: Cumplido."
function splitStatus(description) {
    const match = /\s*Estado:\s*([^.]+)\.?\s*$/.exec(description || '');
    if (!match) return { text: description || '', status: null };
    return { text: description.slice(0, match.index).trim(), status: match[1].trim() };
}

function buildRow(log) {
    const tr = document.createElement('tr');
    tr.dataset.type = log.type;
    const { text, status } = splitStatus(log.description);

    // Fecha y hora
    const tdDate = document.createElement('td');
    tdDate.className = 'c-date';
    tdDate.textContent = formatDate(log.date);
    if (log.time) {
        const time = document.createElement('span');
        time.className = 'time';
        time.textContent = `${log.time} hs`;
        tdDate.appendChild(time);
    }
    tr.appendChild(tdDate);

    // Tipo y numero de tramite
    const tdTicket = document.createElement('td');
    tdTicket.className = 'c-ticket';
    const [typeLabel, typeCls] = TYPE_BADGES[log.type] || TYPE_BADGES.reclamo;
    tdTicket.appendChild(badge(typeLabel, typeCls));
    if (log.ticket && log.ticket !== 'N/A') {
        const strong = document.createElement('strong');
        strong.textContent = log.ticket;
        tdTicket.appendChild(strong);
    }
    tr.appendChild(tdTicket);

    // Estado informado por el GCBA
    const tdStatus = document.createElement('td');
    tdStatus.className = 'c-status';
    if (status) {
        const open = /^iniciad/i.test(status);
        tdStatus.appendChild(badge(status, open ? 'badge-warning' : 'badge-muted'));
    } else {
        emptyCell(tdStatus);
    }
    tr.appendChild(tdStatus);

    // Evidencia: medicion y/o video
    const tdEvidence = document.createElement('td');
    tdEvidence.className = 'c-evidence';
    if (log.dba) tdEvidence.appendChild(badge(`${log.dba} dBA`, 'badge-danger'));
    if (log.youtube_id && log.youtube_id.startsWith('PENDING')) {
        tdEvidence.appendChild(badge('Video pendiente de subida', 'badge-warning'));
    } else if (log.youtube_id) {
        const link = document.createElement('a');
        link.href = `https://youtu.be/${log.youtube_id}`;
        link.target = '_blank';
        link.rel = 'noopener';
        link.className = 'link';
        link.textContent = '▶ Ver video';
        tdEvidence.appendChild(link);
    }
    if (!tdEvidence.childNodes.length) emptyCell(tdEvidence);
    tr.appendChild(tdEvidence);

    // Descripcion
    const tdDesc = document.createElement('td');
    tdDesc.className = 'c-desc';
    tdDesc.textContent = text;
    tr.appendChild(tdDesc);

    return tr;
}

function buildFilters(logs, tbody) {
    const container = document.getElementById('log-filters');
    if (!container) return;

    FILTERS.forEach(filter => {
        const count = filter.key === 'all'
            ? logs.length
            : logs.filter(log => log.type === filter.key).length;
        if (!count) return;

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'chip';
        button.setAttribute('aria-pressed', String(filter.key === 'all'));
        button.textContent = `${filter.label} `;
        const n = document.createElement('span');
        n.className = 'chip-count';
        n.textContent = count;
        button.appendChild(n);

        button.addEventListener('click', () => {
            container.querySelectorAll('.chip').forEach(chip => chip.setAttribute('aria-pressed', 'false'));
            button.setAttribute('aria-pressed', 'true');
            tbody.querySelectorAll('tr').forEach(tr => {
                tr.hidden = filter.key !== 'all' && tr.dataset.type !== filter.key;
            });
        });
        container.appendChild(button);
    });
}

async function loadLogs() {
    try {
        // cache-buster: la bitacora cambia seguido y Pages sirve max-age=14400
        const response = await fetch(`data/logs.json?v=${Date.now()}`, { cache: 'no-store' });
        const logs = await response.json();

        updateClaimCount(logs);

        const tbody = document.getElementById('logs-body');
        logs.forEach(log => tbody.appendChild(buildRow(log)));
        buildFilters(logs, tbody);
    } catch (error) {
        console.error('Error cargando logs:', error);
    }
}

function loadGallery() {
    const images = [
        "colchon1.jpeg",
        "colchon2.jpeg",
        "meo.jpeg",
        "20260410_202250.jpg",
        "20260429_200636.jpg",
        "IMG-20260219-WA0011.jpg",
        "IMG-20260404-WA0006.jpg",
        "IMG-20260404-WA0010.jpg"
    ];

    // Duplicamos el array para el efecto de scroll infinito (circular)
    const displayImages = [...images, ...images];

    const grid = document.getElementById('gallery-grid');
    if (!grid) return;

    displayImages.forEach((img, i) => {
        const a = document.createElement('a');
        // La segunda mitad solo existe para el loop de la animacion
        if (i >= images.length) { a.className = 'dup'; a.setAttribute('aria-hidden', 'true'); a.tabIndex = -1; }
        a.href = `assets/img/logs/${img}`;
        a.target = "_blank"; // open full image in new tab

        const imgEl = document.createElement('img');
        imgEl.src = `assets/img/logs/thumb_${img}`;
        imgEl.alt = "Evidencia de contenedores desbordados";
        imgEl.loading = "lazy";

        // Fallback just in case thumbnail generation failed or wasn't run
        imgEl.onerror = function () {
            this.onerror = null;
            this.src = `assets/img/logs/${img}`;
        };

        a.appendChild(imgEl);
        grid.appendChild(a);
    });
}
