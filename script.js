// ==========================
// script.js - Fly Mídia Enxuto + faturas ocultas
// ==========================

// Inicialização
document.addEventListener('DOMContentLoaded', () => {
    console.log("🔥 script.js carregado");
    document.getElementById("adminSection").style.display = "none";
    document.getElementById("navbar").style.display = "flex";
    document.getElementById("loginSection").style.display = "block";
    checkAuthState();
});

// --------------------------
// Utilitários
// --------------------------
function formatarCPF(cpf) {
    cpf = String(cpf||'').replace(/\D/g,'');
    if(cpf.length===11) return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/,"$1.$2.$3-$4");
    return cpf;
}
function formatarData(data){
    const d=new Date(data);
    if(isNaN(d)) return data;
    return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`;
}
function formatarValor(v){
    return new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(parseFloat(v)||0);
}

// --------------------------
// Auth Admin
// --------------------------
async function loginAdmin(e){
    e.preventDefault();
    const email=document.getElementById("emailLogin").value;
    const senha=document.getElementById("senhaLogin").value;
    try{
        await auth.signInWithEmailAndPassword(email,senha);
        mostrarPainel();
    }catch(e){
        console.error(e);
        const err=document.getElementById("loginError");
        if(err){ err.textContent="Email ou senha incorretos."; err.style.display="block"; }
    }
}

function checkAuthState(){
    if(typeof auth==='undefined'){ console.warn("Auth não definido"); return; }
    auth.onAuthStateChanged(user=>{
        if(user) mostrarPainel();
        else document.getElementById("loginSection").style.display="block";
    });
}
function mostrarPainel(){
    document.getElementById("loginSection").style.display="none";
    document.getElementById("adminSection").style.display="block";
    document.getElementById("navbar").style.display="block";
    carregarTabela();
}

// --------------------------
// CRUD Contratos
// --------------------------
async function salvarContrato(e){
    e.preventDefault();
    const id=document.getElementById("editId").value||"";
    let total=0;
    const itens=[];
    document.querySelectorAll('#itensContainer .item').forEach(it=>{
        const sel=it.querySelector('.tipoItem');
        const qtd=parseInt(it.querySelector('.quantidadeItem').value||1);
        const nome=sel.options[sel.selectedIndex].text;
        const preco=parseFloat(sel.selectedOptions[0]?.dataset.preco||0);
        itens.push({nome,quantidade:qtd,preco,subtotal:preco*qtd});
        total+=preco*qtd;
    });
    const desconto=parseFloat(document.getElementById('desconto').value||0);
    if(desconto>0) total-=(total*desconto/100);

    const contrato={
        nome_empresa:document.getElementById("nomeEmpresa").value,
        cpf_cliente:formatarCPF(document.getElementById("cpfCliente").value),
        telefone:(document.getElementById("telefoneCliente").value||"").replace(/\D/g,''),
        itens_contrato:itens,
        valor_contrato:parseFloat(total.toFixed(2)),
        data_vencimento:document.getElementById("dataVencimento").value,
        cidade:document.getElementById("cidade").value,
        local_divulgacao:document.getElementById("localDivulgacao").value||"",
        admin_responsavel:document.getElementById("adminResponsavel").value||'',
        status_pagamento:!!document.getElementById("statusPagamento").checked,
        observacoes:document.getElementById("observacoes").value||'',
        atualizado_em:new Date().toISOString()
    };
    try{
        if(id) await db.collection("contratos").doc(id).update(contrato);
        else await db.collection("contratos").add(contrato);
        alert("✅ Contrato salvo.");
        limparFormulario(); carregarTabela();
    }catch(err){ console.error(err); alert("Erro ao salvar."); }
}

function limparFormulario(){
    document.getElementById("contractForm")?.reset();
    document.getElementById("editId").value="";
    document.getElementById('itensContainer').innerHTML=`<div class="item">         <select class="tipoItem" onchange="calcularTotal()" required>             <option value="">Selecione...</option>             <option value="banner" data-preco="59.99">Banner (R$59,99)</option>             <option value="videoGif" data-preco="79.99">Vídeo GIF (R$79,99)</option>             <option value="videoEmpresarial" data-preco="99.99">Vídeo Empresarial (R$99,99)</option>         </select>         <input type="number" class="quantidadeItem" min="1" value="1" onchange="calcularTotal()" style="width:80px;margin-left:8px;">         <button type="button" class="btn btn-secondary" onclick="removerItem(this)" style="margin-left:8px;">🗑️</button>     </div>`;
    calcularTotal();
}

async function carregarTabela(){
    const tbody=document.getElementById("contractsTableBody");
    if(!tbody) return;
    tbody.innerHTML=`<tr><td colspan="10" style="text-align:center">Carregando...</td></tr>`;
    try{
        const snap=await db.collection("contratos").orderBy("data_vencimento","asc").get();
        tbody.innerHTML="";
        if(snap.empty) tbody.innerHTML=`<tr><td colspan="10" style="text-align:center">Nenhum contrato cadastrado.</td></tr>`;
        else snap.forEach(doc=>{
            const c=doc.data();
            const produtos=(c.itens_contrato||[]).map(i=>`${i.nome} (x${i.quantidade})`).join(", ");
            const statusHtml=c.status_pagamento?`<span class="status-pago">Pago</span>`:`<span class="status-pendente">Pendente</span>`;
            tbody.innerHTML+=`<tr>                 <td>${c.nome_empresa}</td>                 <td>${c.cpf_cliente||'—'}</td>                 <td>${c.telefone||'—'}</td>                 <td>${produtos||'—'}</td>                 <td>${formatarValor(c.valor_contrato||0)}</td>                 <td>${formatarData(c.data_vencimento||'')}</td>                 <td>${c.cidade||'—'}</td>                 <td>${c.local_divulgacao||'—'}</td>                 <td>${statusHtml}</td>                 <td>                     <button class="btn btn-secondary" onclick="editarContrato('${doc.id}')">Editar</button>                     <button class="btn btn-danger" onclick="excluirContrato('${doc.id}')">Excluir</button>
                ${!c.status_pagamento?`<button class="btn btn-success" onclick="marcarPago('${doc.id}')">💰 Pago</button>`:''}                 </td>             </tr>`;
        });
    }catch(err){ console.error(err); tbody.innerHTML=`<tr><td colspan="10" style="text-align:center;color:red;">Erro ao carregar contratos.</td></tr>`; }
}

// --------------------------
// Marcar como pago e gerar faturas internas
// --------------------------
async function marcarPago(id){
    try{
        const contratoRef = db.collection("contratos").doc(id);
        const doc = await contratoRef.get();
        if(!doc.exists){ alert("Contrato não encontrado."); return; }
        const dados = doc.data();

        // Gera 12 faturas internas no array 'faturas'
        const faturas = [];
        let dataAtual = new Date(dados.data_vencimento);
        for(let i=1; i<=12; i++){
            const novaData = new Date(dataAtual);
            novaData.setMonth(dataAtual.getMonth()+i);
            faturas.push({
                data_vencimento: novaData.toISOString().split("T")[0],
                valor: dados.valor_contrato,
                status_pagamento: false
            });
        }

        await contratoRef.update({
            status_pagamento: true,
            faturas: faturas,
            atualizado_em: new Date().toISOString()
        });

        alert("✅ Pago e 12 faturas internas criadas!");
        carregarTabela();

    }catch(err){ console.error(err); alert("Erro ao marcar pago e gerar faturas."); }
}

// --------------------------
// Itens dinâmicos
// --------------------------
function adicionarItem(){
    const container=document.getElementById('itensContainer');
    const novo=document.createElement('div'); novo.classList.add('item');
    novo.innerHTML=`<select class="tipoItem" onchange="calcularTotal()" required>         <option value="">Selecione...</option>         <option value="banner" data-preco="59.99">Banner (R$59,99)</option>         <option value="videoGif" data-preco="79.99">Vídeo GIF (R$79,99)</option>         <option value="videoEmpresarial" data-preco="99.99">Vídeo Empresarial (R$99,99)</option>     </select>     <input type="number" class="quantidadeItem" min="1" value="1" onchange="calcularTotal()" style="width:80px;margin-left:8px;">     <button type="button" class="btn btn-secondary" onclick="removerItem(this)" style="margin-left:8px;">🗑️</button>`;
    container.appendChild(novo); calcularTotal();
}
function removerItem(btn){ btn.parentElement.remove(); calcularTotal(); }
function calcularTotal(){
    let total=0;
    document.querySelectorAll('#itensContainer .item').forEach(it=>{
        const sel=it.querySelector('.tipoItem');
        const qtd=parseInt(it.querySelector('.quantidadeItem').value||1);
        const preco=parseFloat(sel.selectedOptions[0]?.dataset.preco||0);
        total+=preco*qtd;
    });
    const desconto=parseFloat(document.getElementById('desconto').value||0);
    if(!isNaN(desconto)&&desconto>0) total-=total*desconto/100;
    if(document.getElementById('valorContrato')) document.getElementById('valorContrato').value=total.toFixed(2);
}

// --------------------------
// Consultar CPF Cliente (versão com faturas escondidas e toggle)
// --------------------------
async function consultarCPF(){
  const cpf=formatarCPF(document.getElementById("cpfInput").value.trim());
  const err=document.getElementById("errorMessage");
  const loginCard=document.getElementById("loginCard");
  const clientArea=document.getElementById("clientArea");
  const contractsList=document.getElementById("contractsList");
  if(!cpf||cpf.replace(/\D/g,'').length<11){
    if(err){ err.textContent="CPF inválido."; err.style.display='block'; }
    if(contractsList) contractsList.innerHTML='';
    return;
  }

  try{
    if(err){ err.style.display='none'; }
    const snap=await db.collection("contratos").where("cpf_cliente","==",cpf).orderBy("data_vencimento","asc").get();
    if(snap.empty){
      if(err){ err.textContent="Nenhum contrato encontrado."; err.style.display='block'; }
      if(contractsList) contractsList.innerHTML='';
      return;
    }

    if(loginCard) loginCard.style.display='none';
    if(clientArea) clientArea.style.display='block';
    if(contractsList) contractsList.innerHTML='';

    snap.forEach(doc=>{
      const c=doc.data();
      const id = doc.id;
      const status=c.status_pagamento?'Pago':'Pendente';
      const statusClass=c.status_pagamento?'status-pago':'status-pendente';
      const produtos=(c.itens_contrato||[]).map(i=>`${i.nome} (x${i.quantidade})`).join(", ");
      const venc=formatarData(c.data_vencimento);
      const valor=formatarValor(c.valor_contrato||0);
      const faturasHtml=(c.faturas||[]).map((f,i)=>`<div>${i+1}. Venc: ${formatarData(f.data_vencimento)} — ${formatarValor(f.valor)} — ${f.status_pagamento?'✅ Pago':'⏳ Pendente'}</div>`).join("");

      const msgPix = `Olá, sou ${c.nome_empresa}, de ${c.cidade||'—'}, referente ao contrato em ${c.local_divulgacao||'—'}. Vence em ${venc}, valor ${valor}. Quero pagar via PIX.`;

      const card=document.createElement('div');
      card.classList.add('contract-card','mb-3','card','p-3');
      card.innerHTML=`
        <div class="d-flex justify-content-between align-items-start">
          <div>
            <div style="font-weight:800;color:var(--card)">${c.nome_empresa||'Cliente'}</div>
            <div class="contract-meta">${produtos} — <span style="font-weight:700">${valor}</span></div>
            <div class="contract-meta">Local: ${(c.local_divulgacao||'—').toUpperCase()}</div>
          </div>
          <div style="text-align:right">
            <div class="badge ${statusClass}" style="font-weight:700;padding:6px 10px;border-radius:8px;">${status}</div>
            <div class="contract-meta mt-2">Venc: ${venc}</div>
            <div class="mt-2">
              <button class="btn btn-outline-primary btn-sm" onclick="toggleDetalhes('${id}')">👁️ Ver faturas</button>
            </div>
          </div>
        </div>

        <div id="detalhes-${id}" class="contract-detalhes mt-3" style="display:none;">
          <hr>
          <div><strong>Itens:</strong> ${produtos||'—'}</div>
          <div><strong>Observações:</strong> ${c.observacoes||'—'}</div>
          <div><strong>Faturas:</strong>${faturasHtml||'<br>Sem faturas'}</div>
          <div class="mt-2 d-flex gap-2">
            ${!c.status_pagamento ? `<button class="btn btn-sm btn-primary" onclick="abrirWhatsApp('5575998713085','${msgPix.replace(/'/g,"\\'")}')">💸 Fazer PIX via WhatsApp</button>` : `<div class="status-pago p-2 rounded">✅ Pago</div>`}
            <button class="btn btn-sm btn-outline-secondary" onclick="copiarDetalhes('${id}')"><i class="bi bi-clipboard"></i> Copiar resumo</button>
          </div>
        </div>
      `;
      contractsList.appendChild(card);
    });

  }catch(e){
    console.error(e);
    if(err){ err.textContent="Erro ao consultar."; err.style.display='block'; }
    if(contractsList) contractsList.innerHTML='';
  }
}

// Toggle — exibe / oculta um detalhe de contrato específico
function toggleDetalhes(id){
  const el = document.getElementById(`detalhes-${id}`);
  if(!el) return;
  if(el.style.display==='none' || getComputedStyle(el).display==='none'){
    el.style.display='block';
    el.style.maxHeight = '0';
    setTimeout(()=>{ el.style.transition = 'max-height 300ms ease'; el.style.maxHeight = '600px'; },10);
  } else {
    el.style.maxHeight = '0';
    setTimeout(()=>{ el.style.display='none'; el.style.transition=''; el.style.maxHeight=''; },300);
  }
}

// Copiar resumo do contrato (útil para colar no WhatsApp)
function copiarDetalhes(id){
  const el = document.getElementById(`detalhes-${id}`);
  if(!el) return;
  const cardRoot = el.parentElement;
  const empresa = cardRoot.querySelector('div > div[style*="font-weight:800"]')?.textContent?.trim() || '';
  const itens = cardRoot.querySelector('.contract-meta')?.textContent?.trim() || '';
  const venc = cardRoot.querySelector('.contract-meta.mt-2')?.textContent?.trim() || '';
  const obs = el.querySelector('div:nth-child(2)')?.textContent?.replace('Observações:','').trim() || '';
  const texto = `${empresa}\n${itens}\n${venc}\nObservações: ${obs}`;
  navigator.clipboard?.writeText(texto).then(()=>{ alert('Resumo copiado.'); }).catch(()=>{ alert('Não foi possível copiar.'); });
}

// --------------------------
// WhatsApp
// --------------------------
function abrirWhatsApp(telefone,mensagem){
  const num=telefone.replace(/\D/g,''); 
  if(!num) return alert("Telefone inválido");
  window.open(`https://wa.me/${num}?text=${encodeURIComponent(mensagem)}`,'_blank');
}
