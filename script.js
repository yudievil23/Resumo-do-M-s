let dbContas = JSON.parse(localStorage.getItem('finance_db')) || [];
let financeChart = null;

const meses = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

document.addEventListener('DOMContentLoaded', () => {
    popularFiltros();
    renderizarDashboard();
    
    document.getElementById('filtroMes').addEventListener('change', renderizarDashboard);
    document.getElementById('filtroAno').addEventListener('change', renderizarDashboard);
    document.getElementById('buscaConta').addEventListener('input', renderizarDashboard);
    document.getElementById('formFinanceiro').addEventListener('submit', salvarLancamento);
});

function popularFiltros() {
    const selMes = document.getElementById('filtroMes');
    const selAno = document.getElementById('filtroAno');
    const hoje = new Date();

    meses.forEach((m, i) => {
        let opt = new Option(m, i);
        if(i === hoje.getMonth()) opt.selected = true;
        selMes.add(opt);
    });

    for(let a = hoje.getFullYear() - 2; a <= hoje.getFullYear() + 2; a++) {
        let opt = new Option(a, a);
        if(a === hoje.getFullYear()) opt.selected = true;
        selAno.add(opt);
    }
}

function abrirModal(tipo) {
    const modal = document.getElementById('modalLancamento');
    const form = document.getElementById('formFinanceiro');
    form.reset();
    document.getElementById('editId').value = "";
    document.getElementById('tipoLancamento').value = tipo;
    document.getElementById('imgPreview').innerHTML = "";
    
    if(tipo === 'boleto') {
        document.getElementById('modalTitle').innerText = "Novo Boleto";
        document.getElementById('camposSimples').style.display = "flex";
        document.getElementById('camposParcelados').style.display = "none";
        document.getElementById('valor').required = true;
        document.getElementById('data').required = true;
    } else {
        document.getElementById('modalTitle').innerText = "Conta Parcelada";
        document.getElementById('camposSimples').style.display = "none";
        document.getElementById('camposParcelados').style.display = "block";
        document.getElementById('valorTotal').required = true;
        document.getElementById('qtdParcelas').required = true;
    }
    
    modal.style.display = "block";
}

function fecharModal() {
    document.getElementById('modalLancamento').style.display = "none";
}

function previewImage(input) {
    const preview = document.getElementById('imgPreview');
    preview.innerHTML = "";
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = function(e) {
            const img = document.createElement('img');
            img.src = e.target.result;
            preview.appendChild(img);
        }
        reader.readAsDataURL(input.files[0]);
    }
}

function salvarLancamento(e) {
    e.preventDefault();
    const tipo = document.getElementById('tipoLancamento').value;
    const editId = document.getElementById('editId').value;
    const imgElement = document.querySelector('#imgPreview img');
    const imgBase64 = imgElement ? imgElement.src : null;
    const categoria = document.getElementById('categoria').value;

    if(editId) {
        dbContas = dbContas.filter(c => c.id != editId);
    }

    if(tipo === 'boleto') {
        const item = {
            id: Date.now(),
            nome: document.getElementById('nome').value,
            valor: parseFloat(document.getElementById('valor').value),
            data: document.getElementById('data').value,
            categoria: categoria,
            status: document.getElementById('status').value,
            imagem: imgBase64,
            tipo: 'boleto'
        };
        dbContas.push(item);
    } else {
        const valorTotal = parseFloat(document.getElementById('valorTotal').value);
        const qtd = parseInt(document.getElementById('qtdParcelas').value);
        const valorParcela = parseFloat(document.getElementById('valorParcela').value) || (valorTotal / qtd);
        const dataRef = new Date(document.getElementById('dataInicial').value + "T12:00:00");

        for(let i = 0; i < qtd; i++) {
            let dataParcela = new Date(dataRef);
            dataParcela.setMonth(dataRef.getMonth() + i);
            
            dbContas.push({
                id: Date.now() + i,
                nome: `${document.getElementById('nome').value} (${i+1}/${qtd})`,
                valor: valorParcela,
                data: dataParcela.toISOString().split('T')[0],
                categoria: categoria,
                status: document.getElementById('status').value,
                imagem: imgBase64,
                tipo: 'parcela'
            });
        }
    }

    localStorage.setItem('finance_db', JSON.stringify(dbContas));
    fecharModal();
    renderizarDashboard();
}

function renderizarDashboard() {
    const mesFiltro = parseInt(document.getElementById('filtroMes').value);
    const anoFiltro = parseInt(document.getElementById('filtroAno').value);
    const busca = document.getElementById('buscaConta').value.toLowerCase();
    const container = document.getElementById('cardsContainer');
    
    container.innerHTML = "";
    
    let filtrados = dbContas.filter(item => {
        const dt = new Date(item.data + "T12:00:00");
        const matchData = dt.getMonth() === mesFiltro && dt.getFullYear() === anoFiltro;
        const matchBusca = item.nome.toLowerCase().includes(busca);
        return matchData && matchBusca;
    });

    let total = 0, pago = 0, pendente = 0;

    filtrados.sort((a, b) => new Date(a.data) - new Date(b.data)).forEach(item => {
        total += item.valor;
        if(item.status === 'pago') pago += item.valor;
        else pendente += item.valor;

        const card = document.createElement('div');
        const hoje = new Date();
        hoje.setHours(0,0,0,0);
        const dtVenc = new Date(item.data + "T12:00:00");
        dtVenc.setHours(0,0,0,0);
        
        const diffTime = dtVenc - hoje;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        let labelVenc = "";
        let classeCor = item.status === 'pago' ? 'pago' : 'pendente';

        if(item.status === 'pendente') {
            if(diffDays < 0) labelVenc = `Atrasado ${Math.abs(diffDays)} dias`;
            else if(diffDays === 0) labelVenc = "Vence hoje";
            else {
                labelVenc = `Faltam ${diffDays} dias`;
                if(diffDays <= 3) classeCor = 'atencao';
            }
        } else {
            labelVenc = "Concluído";
        }

        card.className = `card ${classeCor}`;
        card.innerHTML = `
            ${item.imagem ? `<img src="${item.imagem}" class="card-img">` : '<div class="card-img" style="display:flex;align-items:center;justify-content:center"><i class="fas fa-file-invoice-dollar fa-3x" style="color:#333"></i></div>'}
            <div class="card-content">
                <div class="card-title">${item.nome} <span style="font-size:10px; color:var(--cinza-texto)">[${item.categoria}]</span></div>
                <div class="card-info">
                    <i class="far fa-calendar-alt"></i> ${dtVenc.toLocaleDateString('pt-BR')}<br>
                    <strong>R$ ${item.valor.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</strong>
                </div>
                <div class="card-status">${labelVenc}</div>
            </div>
            <div class="card-actions">
                <i class="fas fa-check-circle" onclick="toggleStatus(${item.id})" style="color:${item.status === 'pago' ? 'var(--verde-pago)' : '#555'}"></i>
                <i class="fas fa-edit" onclick="editarItem(${item.id})"></i>
                <i class="fas fa-trash" onclick="excluirItem(${item.id})"></i>
            </div>
        `;
        container.appendChild(card);
    });

    document.getElementById('resumoTotal').innerText = `R$ ${total.toLocaleString('pt-BR', {minimumFractionDigits: 2})}`;
    document.getElementById('resumoPago').innerText = `R$ ${pago.toLocaleString('pt-BR', {minimumFractionDigits: 2})}`;
    document.getElementById('resumoPendente').innerText = `R$ ${pendente.toLocaleString('pt-BR', {minimumFractionDigits: 2})}`;
    document.getElementById('resumoQtd').innerText = filtrados.length;

    atualizarGrafico(pago, pendente);
}

function toggleStatus(id) {
    dbContas = dbContas.map(item => {
        if(item.id === id) item.status = item.status === 'pago' ? 'pendente' : 'pago';
        return item;
    });
    localStorage.setItem('finance_db', JSON.stringify(dbContas));
    renderizarDashboard();
}

function excluirItem(id) {
    if(confirm("Deseja excluir este lançamento?")) {
        dbContas = dbContas.filter(item => item.id !== id);
        localStorage.setItem('finance_db', JSON.stringify(dbContas));
        renderizarDashboard();
    }
}

function editarItem(id) {
    const item = dbContas.find(c => c.id === id);
    abrirModal(item.tipo);
    document.getElementById('editId').value = item.id;
    document.getElementById('nome').value = item.nome;
    document.getElementById('categoria').value = item.categoria;
    document.getElementById('status').value = item.status;
    
    if(item.tipo === 'boleto') {
        document.getElementById('valor').value = item.valor;
        document.getElementById('data').value = item.data;
    } else {
        document.getElementById('valorTotal').value = item.valor;
        document.getElementById('dataInicial').value = item.data;
    }
    
    if(item.imagem) {
        const preview = document.getElementById('imgPreview');
        preview.innerHTML = `<img src="${item.imagem}">`;
    }
}

function atualizarGrafico(pago, pendente) {
    const ctx = document.getElementById('financeChart').getContext('2d');
    if(financeChart) financeChart.destroy();
    financeChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Pago', 'Pendente'],
            datasets: [{
                data: [pago, pendente],
                backgroundColor: ['#2ecc71', '#e74c3c'],
                borderWidth: 0
            }]
        },
        options: {
            plugins: {
                legend: { labels: { color: 'white' } }
            }
        }
    });
}