// Script injetado SÓ na prévia do editor (nunca no site público).
// Faz duas coisas: (1) clicar numa área da página avisa o painel qual campo editar;
// (2) links não navegam: links para outras páginas do template trocam a página da prévia.
export function montarPonte({ areas, paginas }) {
  const dados = JSON.stringify({ areas, paginas }).replace(/</g, '\\u003c');
  const codigo = `(function(){
  var D = ${dados};
  var st = document.createElement('style');
  st.textContent = '[data-ed-hover]{outline:2px solid #3b82f6 !important;outline-offset:-2px;cursor:pointer}[data-ed-hover]::after{content:attr(data-ed-rotulo);position:absolute;z-index:99999;top:0;left:0;background:#3b82f6;color:#fff;font:600 11px/1 system-ui,sans-serif;padding:4px 7px;pointer-events:none}';
  document.head.appendChild(st);
  function profundidade(n){var d=0;while(n&&n.parentElement){d++;n=n.parentElement;}return d;}
  function area(alvo){
    var melhor=null,prof=-1;
    for(var i=0;i<D.areas.length;i++){
      var a=D.areas[i]; var m=alvo.closest?alvo.closest(a.seletor):null;
      if(m){var p=profundidade(m); if(p>prof){prof=p;melhor={no:m,campo:a.campo};}}
    }
    return melhor;
  }
  var ultimo=null;
  document.addEventListener('mouseover',function(e){
    var a=area(e.target);
    if(ultimo&&(!a||a.no!==ultimo)){ultimo.removeAttribute('data-ed-hover');ultimo=null;}
    if(a&&a.no!==ultimo){a.no.setAttribute('data-ed-hover','');a.no.setAttribute('data-ed-rotulo','Clique para editar');
      if(getComputedStyle(a.no).position==='static'){a.no.style.position='relative';}
      ultimo=a.no;}
  },true);
  document.addEventListener('click',function(e){
    var link=e.target.closest?e.target.closest('a[href]'):null;
    if(link){
      var h=link.getAttribute('href')||''; var arq=h.split('#')[0];
      if(arq&&D.paginas.indexOf(arq)>=0){e.preventDefault();parent.postMessage({ponte:1,tipo:'pagina',arquivo:arq},'*');return;}
      if(h.charAt(0)==='#'&&h.length>1){e.preventDefault();var el=document.getElementById(h.slice(1));if(el)el.scrollIntoView({behavior:'smooth'});}
      else if(/^(https?:|tel:|mailto:|\\/\\/)/.test(h)){e.preventDefault();}
    }
    var a=area(e.target);
    if(a)parent.postMessage({ponte:1,tipo:'editar',campo:a.campo},'*');
  },true);
  document.addEventListener('submit',function(e){e.preventDefault();},true);
})();`;
  return `<script>${codigo}</script>`;
}

// Na prévia, popups de "primeira visita" atrapalham a edição. Em vez de gravar no armazenamento do
// navegador (que é compartilhado com o painel), o iframe passa a responder "já visto" para as chaves
// que o template declara em editor.silenciar. Roda antes de qualquer script do template.
export function montarSilenciador(silenciar) {
  if (!silenciar) return '';
  const dados = JSON.stringify(silenciar).replace(/</g, '\\u003c');
  const codigo = `(function(){
  var S=${dados};
  var g=Storage.prototype.getItem;
  Storage.prototype.getItem=function(k){
    var m=this===window.localStorage?S.local:(this===window.sessionStorage?S.session:null);
    if(m&&Object.prototype.hasOwnProperty.call(m,k)){var v=m[k];return v==='$agora'?String(Date.now()):v;}
    return g.call(this,k);
  };
})();`;
  return `<script>${codigo}</script>`;
}
