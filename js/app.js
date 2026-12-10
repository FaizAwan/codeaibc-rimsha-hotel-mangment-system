/* ---------- Utility Functions ---------- */
const STORAGE_KEY = 'hotelData';
function getData(){
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {
        rooms: [], guests: [], bookings: [], services: [], payments: []
    };
}
function saveData(data){
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

/* ---------- Simple Auth ---------- */
const passwords = {
    receptionist: 'receptionist',
    guest: 'guest',
    housekeeping: 'housekeeping'
};

document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', e => {
            e.preventDefault();
            const role = document.getElementById('role').value;
            const pwd = document.getElementById('password').value;
            if (passwords[role] && pwd === passwords[role]) {
                // simple token – just the role name
                sessionStorage.setItem('hotelRole', role);
                window.location.href = `${role}.html`;
            } else {
                alert('Invalid role or password');
            }
        });
    }

    // Dashboard links – hide sections not belonging to role
    const role = sessionStorage.getItem('hotelRole');
    if (role) {
        const rolePages = {
            receptionist: ['rooms','guests','bookings','services','payments','report'],
            guest: ['bookings','services','payments','report'],
            housekeeping: ['rooms','report']
        };
        document.querySelectorAll('.dashboard a').forEach(a => {
            const target = a.getAttribute('data-target');
            if (!rolePages[role].includes(target)) a.style.display='none';
        });
    }

    // Generic form handler for Add / Edit
    const urlParams = new URLSearchParams(window.location.search);
    const action = urlParams.get('action'); // add, edit, delete, search
    const entity = urlParams.get('entity'); // rooms, guests, bookings, services, payments

    if (entity && action) {
        handleCrud(entity, action);
    }
});

/* ---------- CRUD Handlers ---------- */
function handleCrud(entity, action){
    const form = document.getElementById('crudForm');
    const tableDiv = document.getElementById('tableDiv');
    const data = getData();

    // ---------- Add ----------
    if (action === 'add') {
        form.onsubmit = e => {
            e.preventDefault();
            const newItem = serializeForm(form);
            // special rule for bookings: no double booking
            if (entity === 'bookings') {
                const conflict = data.bookings.some(b =>
                    b.roomId === newItem.roomId && b.date === newItem.date
                );
                if (conflict) {
                    alert('Room already booked for this date');
                    return;
                }
            }
            newItem.id = Date.now(); // simple id
            data[entity].push(newItem);
            saveData(data);
            alert('Added successfully');
            form.reset();
        };
    }

    // ---------- Search ----------
    if (action === 'search') {
        form.onsubmit = e => {
            e.preventDefault();
            const criteria = serializeForm(form);
            const results = data[entity].filter(item => {
                return Object.keys(criteria).every(key => {
                    if (!criteria[key]) return true;
                    return String(item[key]).toLowerCase().includes(String(criteria[key]).toLowerCase());
                });
            });
            renderTable(results);
        };
    }

    // ---------- Edit ----------
    if (action === 'edit') {
        const editId = urlParams.get('id');
        const existing = data[entity].find(i => i.id == editId);
        if (!existing) {
            alert('Item not found');
            return;
        }
        // fill form
        Object.keys(existing).forEach(k => {
            const el = form.querySelector(`[name="${k}"]`);
            if (el) el.value = existing[k];
        });
        form.onsubmit = e => {
            e.preventDefault();
            const updated = serializeForm(form);
            Object.assign(existing, updated);
            saveData(data);
            alert('Updated successfully');
        };
    }

    // ---------- Delete ----------
    if (action === 'delete') {
        const delId = urlParams.get('id');
        const index = data[entity].findIndex(i => i.id == delId);
        if (index === -1) { alert('Not found'); return; }
        if (confirm('Delete this record?')) {
            data[entity].splice(index,1);
            saveData(data);
            alert('Deleted');
        }
    }

    // ---------- Render Table (used by search & generic view) ----------
    function renderTable(arr){
        if (!tableDiv) return;
        let html = '<table><thead><tr>';
        if (arr.length===0){
            tableDiv.innerHTML = '<p>No records found.</p>';
            return;
        }
        Object.keys(arr[0]).forEach(k=>{
            html+=`<th>${k}</th>`;
        });
        html+='</tr></thead><tbody>';
        arr.forEach(item=>{
            html+='<tr>';
            Object.values(item).forEach(v=>{html+=`<td>${v}</td>`;});
            // edit/delete links (only for receptionist)
            if (sessionStorage.getItem('hotelRole')==='receptionist'){
                html+=`<td>
                    <a href="${entity}.html?action=edit&id=${item.id}">Edit</a> |
                    <a href="${entity}.html?action=delete&id=${item.id}">Delete</a>
                </td>`;
            }
            html+='</tr>';
        });
        html+='</tbody></table>';
        tableDiv.innerHTML = html;
    }
}

/* ---------- Helper ---------- */
function serializeForm(form){
    const obj = {};
    new FormData(form).forEach((value, key) => {
        obj[key] = value.trim();
    });
    return obj;
}

/* ---------- Dashboard Data ---------- */
function loadDashboard(){
    const role = sessionStorage.getItem('hotelRole');
    const data = getData();
    const totals = {
        rooms: data.rooms.length,
        guests: data.guests.length,
        bookings: data.bookings.length,
        services: data.services.length,
        payments: data.payments.reduce((sum,p)=>sum+parseFloat(p.amount||0),0)
    };
    document.getElementById('totalRooms').textContent = totals.rooms;
    document.getElementById('totalGuests').textContent = totals.guests;
    document.getElementById('totalBookings').textContent = totals.bookings;
    document.getElementById('totalPayments').textContent = `$${totals.payments.toFixed(2)}`;
}

/* ---------- Printable Report ---------- */
function printReport(){
    const data = getData();
    let html = '<h2>Hotel Report</h2>';
    html+='<h3>Rooms</h3>'+arrayToTable(data.rooms);
    html+='<h3>Guests</h3>'+arrayToTable(data.guests);
    html+='<h3>Bookings</h3>'+arrayToTable(data.bookings);
    html+='<h3>Services</h3>'+arrayToTable(data.services);
    html+='<h3>Payments</h3>'+arrayToTable(data.payments);
    const w = window.open('', 'Report','width=800,height=600');
    w.document.write('<html><head><title>Report</title></head><body>');
    w.document.write(html);
    w.document.write('</body></html>');
    w.document.close();
    w.print();
}
function arrayToTable(arr){
    if (!arr.length) return '<p>No records</p>';
    let t='<table><thead><tr>';
    Object.keys(arr[0]).forEach(k=>t+=`<th>${k}</th>`);
    t+='</tr></thead><tbody>';
    arr.forEach(item=>{
        t+='<tr>';
        Object.values(item).forEach(v=>t+=`<td>${v}</td>`);
        t+='</tr>';
    });
    t+='</tbody></table>';
    return t;
}