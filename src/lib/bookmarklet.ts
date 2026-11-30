/**
 * Script do "favorito mágico". Roda NA PÁGINA DA LOJA (no navegador do
 * usuário), lê nome/foto/preço e abre o app com o formulário pré-preenchido.
 *
 * Escrito em ES5 e sem comentários dentro da string, porque vira uma URL
 * `javascript:` de uma linha só.
 */
const SOURCE = `
(function(){
var d=document;
function q(s){try{return d.querySelector(s)}catch(e){return null}}
function m(k){var e=q('meta[property="'+k+'"]')||q('meta[name="'+k+'"]')||q('meta[itemprop="'+k+'"]');return e&&e.getAttribute('content')||''}
function txt(s){var e=q(s);return e?(e.textContent||'').replace(/\\s+/g,' ').trim():''}
var p=null;
var ld=d.querySelectorAll('script[type="application/ld+json"]');
for(var i=0;i<ld.length&&!p;i++){
try{
var st=[].concat(JSON.parse(ld[i].textContent));
while(st.length){
var n=st.pop();
if(!n||typeof n!=='object')continue;
if(n['@graph'])st=st.concat(n['@graph']);
var t=n['@type'];
if(t==='Product'||(Array.isArray(t)&&t.indexOf('Product')>=0)){p=n;break}
}
}catch(e){}
}
var title=(p&&p.name)||txt('h1.ui-pdp-title')||txt('#productTitle')||txt('[data-testid="heading-product-title"]')||m('og:title')||d.title;
var img=p&&p.image;
if(Array.isArray(img))img=img[0];
if(img&&typeof img==='object')img=img.url||img.contentUrl;
img=img||m('og:image')||(q('#landingImage')&&q('#landingImage').src)||'';
var price='';
if(p&&p.offers){var o=[].concat(p.offers)[0];price=o?(o.price||o.lowPrice||''):''}
price=String(price||m('product:price:amount')||m('og:price:amount')||m('price'));
if(!price){
var f=txt('.ui-pdp-price__second-line .andes-money-amount__fraction');
if(f){var c=txt('.ui-pdp-price__second-line .andes-money-amount__cents');price=f+(c?','+c:'')}
}
if(!price)price=txt('[data-testid="price-value"]')||txt('.a-price .a-offscreen')||txt('.finalPrice');
var canon=q('link[rel="canonical"]');
var url=(canon&&canon.href)||location.href;
var u=new URL('__ORIGIN__/minha-lista/adicionar');
u.searchParams.set('url',url);
if(title)u.searchParams.set('title',String(title).slice(0,300));
if(img&&/^https:/.test(img))u.searchParams.set('image',img);
if(price)u.searchParams.set('price',String(price).slice(0,40));
var w=window.open(u.toString(),'_blank');
if(!w)location.href=u.toString();
})();
`;

export function buildBookmarklet(origin: string) {
  const code = SOURCE.replace("__ORIGIN__", origin)
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("");
  return `javascript:${encodeURIComponent(code)}`;
}
