/* Catálogo de demostración VALMA (precios de ejemplo) */
window.VALMA_COL={Negro:'#1c1c1c',Arena:'#ddd3c4',Vainilla:'#f3ebc4',Cacao:'#7a4a2b','Rosa palo':'#ecc9cd',Cielo:'#c8d3e6'};
window.VALMA_P=[
 [1,'Conjunto Noir','Conjuntos','Negro',189900,[1,4,2],'Chaleco halter con tiras frontales y short de tiro alto.'],
 [2,'Chaleco halter Arena','Tops','Arena',119900,[2,3,4],'Chaleco de lino con escote profundo y tiras frontales.'],
 [3,'Short lino Arena','Shorts','Arena',89900,[3,2,4],'Short de tiro alto con botón y bolsillos.'],
 [4,'Short lino Noir','Shorts','Negro',89900,[4,1,3],'Short de tiro alto en lino negro.'],
 [5,'Top espalda abierta Vainilla','Tops','Vainilla',139900,[5,16,6],'Top halter con amarre en cuello y espalda.'],
 [6,'Conjunto Vainilla','Conjuntos','Vainilla',259900,[6,5,16],'Top halter con amarre y pantalón wide leg.'],
 [7,'Top peplum Cacao','Tops','Cacao',109900,[7],'Top halter con fruncido y lazo al frente.'],
 [8,'Conjunto Rosa palo','Conjuntos','Rosa palo',229900,[8,9,7],'Top peplum con lazo y pantalón de pierna amplia.'],
 [9,'Top peplum Rosa palo','Tops','Rosa palo',109900,[9,8,7],'Top halter con fruncido y lazo al frente.'],
 [10,'Conjunto Cielo','Conjuntos','Cielo',229900,[10,13,12],'Top peplum con lazo y pantalón wide leg.'],
 [11,'Pantalón wide leg Cielo','Pantalones','Cielo',129900,[11,15,13],'Pantalón de lino con pretina elástica.'],
 [12,'Top amarre Cielo','Tops','Cielo',99900,[12,14,10],'Top halter con amarre y vuelo.'],
 [13,'Set Cielo tiro bajo','Conjuntos','Cielo',219900,[13,11,15],'Top con vuelo y pantalón de tiro bajo.'],
 [14,'Top halter Cielo','Tops','Cielo',99900,[14,12],'Top con cuello halter y escote en V.'],
 [15,'Pantalón lino Cielo','Pantalones','Cielo',129900,[15,11],'Pantalón de pierna amplia, caída suave.'],
 [16,'Pantalón wide leg Vainilla','Pantalones','Vainilla',129900,[16,5,6],'Pantalón de lino con bolsillos laterales.'],
 [17,'Chaleco halter Vainilla','Tops','Vainilla',129900,[17,18,16],'Chaleco halter con doble tira frontal y amarre en la espalda.',1],
 [18,'Conjunto chaleco Vainilla','Conjuntos','Vainilla',249900,[18,17,16],'Chaleco halter con tiras y pantalón wide leg de pretina elástica.',1],
 [19,'Top peplum espalda libre Vainilla','Tops','Vainilla',109900,[19,20],'Top halter con vuelo y espalda descubierta.',1],
 [20,'Top peplum Noir','Tops','Negro',109900,[20,21,22],'Top halter con fruncido y lazo al frente.',1],
 [21,'Conjunto peplum Noir','Conjuntos','Negro',219900,[21,22,20],'Top peplum con lazo y pantalón de pierna amplia.',1],
 [22,'Pantalón wide leg Noir','Pantalones','Negro',129900,[22,21],'Pantalón de lino tiro bajo con pretina elástica.',1],
 [23,'Conjunto strapless Cacao','Conjuntos','Cacao',239900,[23],'Top strapless asimétrico y pantalón recto. También en negro y arena.',1],
].map(([id,n,c,col,p,g,d,nw])=>({id,n,c,col,p,g,d,nw:!!nw}));
/* Productos agregados desde el panel del propietario (se guardan en este navegador) */
try{JSON.parse(localStorage.getItem('valma-products')||'[]').forEach(x=>{window.VALMA_P.push(x);if(x.hex&&!window.VALMA_COL[x.col])window.VALMA_COL[x.col]=x.hex})}catch(e){}
