import * as THREE from 'three';

// All furniture is authored with the back against local Z=0 and the feet on Y=0.
export function propKit(materials) {
  const { wood, darkWood: ebony, gold: brass, iron, cloth: velvet, paper: ivory, glass } = materials;
  const cube = new THREE.BoxGeometry();
  const sphere = new THREE.SphereGeometry(1,8,5);
  const cyls = new Map();
  const lathed = new Map();
  const V = THREE.Vector3;
  const up = new V(0,1,0);
  const pi = Math.PI;
  const tau = 2*pi;
  const twist = (r,y) => new THREE.Vector2(r,y);
  // A small library of reusable turned wooden and tarnished brass profiles.
  const profiles = {
    foot: [[.54,0],[.82,.025],[.88,.1],[.58,.17],[.61,.28],[.91,.49],[1,.70],[.8,.85],[.91,.96],[.91,1]],
    stem: [[.8,0],[1,.04],[1,.09],[.68,.13],[.72,.21],[.48,.28],[.62,.67],[.82,.72],[.66,.77],[.92,.85],[.75,.93],[1,1]],
    candle: [[.97,0],[1,.08],[.78,.14],[.74,.23],[.35,.34],[.26,.62],[.55,.72],[.32,.83],[.91,.87],[.8,.94],[.3,.94],[.31,1]],
    vase: [[.76,0],[.84,.07],[.68,.12],[.95,.48],[1,.67],[.56,.84],[.42,.87],[.45,.94],[.55,.99],[.54,1],[.34,1],[.28,.84]],
    crown: [[1,0],[1,.09],[.63,.21],[.98,.49],[.79,.7],[.37,.8],[.15,1],[.01,1]]
  };
  return function build(kind, seed = 1) {
    const root = new THREE.Group();
    root.name = 'Antique / ' + kind;
    let parent = root;
    let state = seed >>> 0;
    const random = () => ((state = (Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
    const add = (geom, material,x,y,z,w=1,h=1,d=1) => {
      const mesh = new THREE.Mesh(geom,material);
      mesh.position.set(x,y,z);
      mesh.scale.set(w,h,d);
      parent.add(mesh);
      return mesh;
    };
    const box = (m,x,y,z,w,h,d) => add(cube,m,x,y,z,w,h,d);
    const oval = (m,x,y,z,w,h,d) => add(sphere,m,x,y,z,w,h,d);
    const tube = (m,x,y,z,r,h,n=8) => {
      if (!cyls.has(n)) cyls.set(n,new THREE.CylinderGeometry(1,1,1,n));
      return add(cyls.get(n),m,x,y,z,r,h,r);
    };
    const disc = (m,x,y,z,r,d,n=24) => {
      const obj = tube(m,x,y,z,r,d,n);
      obj.rotation.x = pi*.5;
      return obj;
    };
    const stick = (m, w, x,y,z, X,Y,Z,d=w) => {
      const v = new V(X-x,Y-y,Z-z);
      const obj = box(m,(x+X)/2,(y+Y)/2,(z+Z)/2,w,v.length(),d);
      obj.quaternion.setFromUnitVectors(up,v.normalize());
      return obj;
    };
    const turn = (id,m,x,y,z,r,h,n=8) => {
      const key = id + n;
      if (!lathed.has(key)) lathed.set(key, new THREE.LatheGeometry(profiles[id].map(v=>twist(...v)),n));
      return add(lathed.get(key),m,x,y,z,r,h,r);
    };
    const group = (x,y,z,make) => {
      const p = parent;
      const gr = new THREE.Group();
      p.add(gr);
      gr.position.set(x,y,z);
      parent = gr;
      make();
      parent = p;
      return gr;
    };
    const panel = (x,y,z,w,h,m=wood) => {
      box(ebony,x,y,z,w,h,.028);
      box(m,x,y,z+.015,w-.042,h-.045,.022);
      box(ebony,x,y,z+.024,w-.078,h-.079,.015);
      box(m,x,y,z+.034,w-.105,h-.108,.012);
    };
    const drawer = (x,y,z,w,h,twin=false) => {
      panel(x,y,z,w,h);
      for(const side of twin?[-1,1]:[0]){
        const X = x+side*w*.28;
        box(brass,X,y,z+.043,.081,.027,.009);
        disc(iron,X,y,z+.053,.011,.029,6);
        disc(brass,X,y,z+.072,.024,.017,8);
      }
    };
    const candelabra = (x,y,z,count) => {
      turn('candle',brass,x,y,z,.073,.21,10);
      for(let i=-Math.floor(count/2);i<=Math.floor(count/2);i++){
        const xx=x+i*.117, yy=y+.208-Math.abs(i)*.036;
        if(i!==0) {
          stick(brass,.016,x,y+.084,z,xx,y+.122,z);
          tube(brass,xx,yy-.023,z,.009,.052,6);
        }
        tube(brass,xx,yy,z,.042,.014,10);
        const h=.08+random()*.125;
        tube(ivory,xx,yy+h*.5,z,.021,h,9);
        tube(iron,xx,yy+h+.005,z,.003,.016,4).rotation.z=.24;
        if(random()>.25) box(ivory,xx-.009,yy+h*.76,z+.018,.006,h*.43,.008);
      }
    };
    const papers = (x,y,z) => {
      for(let i=0;i<4;i++){
        const off = .09*random()-.045;
        const p=group(x+off,y+i*.003+.0015,z+random()*.05,()=>{
          box(ivory,0,0,0,.19,.002,.255);
          if(i===3) {
            for(let j=0;j<9;j++){
              const length=.055+.095*random();
              box(iron,length/2-.073,.0017,-.09+j*.015,length,.0008,.0025);
            }
            tube(velvet,.041,.003,.079,.022,.004,9);
          }
        });
        p.rotation.y=off*12;
      }
    };
    const volume = (x,y,z,w,h,d,m) => {
      return group(x,y,z,()=>{
        box(m,0,h/2,-d/2,w,h,d);
        box(brass,0,h*.86,.001,w*.84,.006,.003);
        box(brass,0,h*.17,.001,w*.86,.005,.003);
        if(random()>.43) {
          box(ebony,0,h*.67,.0015,w*.85,h*.17,.004);
          box(brass,0,h*.68,.004,w*.61,.009,.002);
        }
      });
    };
    const bookMats=[ebony,wood,velvet,iron,ebony,glass,wood];
    const bookMat=()=>bookMats[(random()*bookMats.length)|0];
    const flatBook=(x,y,z,w,h,d,m)=>{
      box(ivory,x,y+h/2,z,w-.012,h-.008,d-.015);
      for (const Y of [y+.004,y+h-.004]) box(m,x,Y,z,w,.008,d);
      box(m,x-w*.5+.005,y+h/2,z,.011,h,d);
    };
    if(kind==='books'){
      // Twin pilasters, a dentilled cornice, and two banks of paper archives.
      const W=2.25;
      box(ebony,0,1.485,.068,W,2.69,.092);
      box(wood,0,.309,.294,W,.465,.45);
      box(ebony,0,.075,.302,W+.163,.15,.56);
      box(wood,0,.152,.303,W+.116,.044,.545);
      for(let i=0;i<3;i++) drawer((i-1)*.694,.35,.502,.678,.319,true);
      for(const i of [-1,0,1]){
        const x=1.086*i;
        box(ebony,x,1.678,.287,.124,2.29,.468);
        box(wood,x,1.68,.518,.082,2.265,.046);
        box(ebony,x,1.68,.54,.021,2.088,.016);
        for(const y of [.579,2.75]){
          box(wood,x,y,.542,.148,.109,.086);
          box(brass,x,y+.006,.589,.05,.05,.009).rotation.z=pi/4;
        }
      }
      for(let row=0;row<=5;row++){
        const y=.544+.444*row;
        box(wood,0,y,.311,W+.04,.049,.409);
        box(ebony,0,y-.008,.509,W+.062,.032,.04);
        if(row===5)break;
        for(const side of [-1,1]) {
          const right=side<0?-.069:1.02;
          const baseY=y+.025;
          const items=3+Math.floor(random()*9);
          let x=right-.946;
          const h=.27+random()*.11;
          if(random()<.32){
            const count=2+Math.floor(random()*4);
            for(let i=0;i<count;i++)flatBook(x+.139+(random()-.5)*.021,baseY+.056*i,.334,.245,.056,.246,bookMat());
            x+=.29;
          }
          for(let i=0;i<items;i++){
            const w=.043+random()*.046;
            if(x+w>right)break;
            const bh=h*(.77+random()*.22);
            const lean=i===items-1&&x+w+.115<right ? .19+random()*.126:0;
            const shift=Math.sin(lean)*bh;
            volume(x+w/2+shift,baseY+.001+lean*w/2,.408+random()*.068,w,bh,.234+random()*.043,bookMat()).rotation.z=lean;
            x+=w+.005+shift;
          }
          if(right-x>.281){
            if(random()>.68){
              const XX=right-.15;
              turn('vase',glass,XX,baseY,.303,.085,.264);
              tube(brass,XX,baseY+.036,.303,.061,.016);
            } else {
              for(let i=0;i<3;i++)flatBook(right-.144+random()*.015,baseY+.058*i,.334,.246,.058,.258,bookMat());
            }
          }
        }
      }
      box(ebony,0,2.855,.295,2.37,.144,.56);
      box(wood,0,2.905,.313,2.43,.082,.586);
      box(ebony,0,2.963,.326,2.5,.061,.631);
      box(brass,0,2.874,.582,2.392,.011,.023);
      for(let i=-14;i<=14;i++)box(wood,i*.077,2.827,.576,.038,.051,.024);
    } else if(kind==='table'){
      for(const x of [-.756,.756]) for(const z of [.115,.492]) turn('foot',ebony,x,0,z,.065,.183);
      box(ebony,0,.514,.29,1.61,.703,.494);
      box(wood,0,.185,.307,1.731,.091,.562);
      box(ebony,0,.237,.296,1.689,.052,.552);
      for(const side of [-1,1]){
        turn('stem',wood,side*.777,.257,.545,.049,.558,10);
        drawer(side*.355,.754,.524,.697,.167);
      }
      drawer(0,.559,.524,1.41,.195,true);
      drawer(0,.357,.524,1.41,.193,true);
      box(wood,0,.867,.303,1.714,.043,.576);
      box(ebony,0,.912,.318,1.79,.055,.621);
      box(brass,0,.886,.606,1.702,.008,.009);
      candelabra(-.552,.94,.253,3);
      papers(.026,.94,.338);
      for(let i=0;i<2;i++)flatBook(.57+i*.026,.94+.06*i,.218,.287,.06,.287,bookMat());
      turn('vase',glass,.585,1.06,.203,.059,.153);
      tube(brass,.585,1.204,.203,.033,.015);
    } else if(kind==='chair'){
      // Hand-pulled diamond upholstery, oval walnut frame and rail.
      for(const side of [-1,1]){
        const x=side*.253;
        turn('stem',wood,x,0,.546,.042,.415);
        turn('stem',ebony,x,0,.139,.039,.415);
        stick(wood,.049,x,.332,.15,x,.845,.09);
        turn('stem',wood,x,.461,.51,.032,.204);
        stick(wood,.055,x,.659,.599,x,.738,.118,.042);
        oval(wood,x,.655,.582,.039,.039,.053);
        box(ebony,x,.409,.345,.06,.095,.447);
        oval(velvet,x,.723,.342,.037,.022,.165).rotation.x=.15;
      }
      box(wood,0,.405,.542,.519,.085,.065);
      box(brass,0,.411,.576,.448,.01,.007);
      oval(ebony,0,.428,.351,.333,.047,.296);
      oval(velvet,0,.481,.349,.326,.078,.306);
      const backY=.989;
      oval(ebony,0,backY,.087,.341,.459,.045);
      const outline=(rx,ry,z,r,m)=>{
        const points=Array.from({length:40},(_,i)=>{
          const a=tau*i/40;
          return new V(Math.cos(a)*rx,backY+Math.sin(a)*ry,z);
        });
        const curve=new THREE.CatmullRomCurve3(points,true);
        add(new THREE.TubeGeometry(curve,40,r,6,true),m,0,0,0);
      };
      outline(.322,.432,.113,.033,wood);
      outline(.291,.398,.138,.008,brass);
      for(const side of [-1,1]){
        oval(wood,side*.085,1.417,.116,.132,.04,.032).rotation.z=-side*.38;
      }
      turn('crown',brass,0,1.435,.123,.043,.096);
      const upholstery=new THREE.PlaneGeometry(.58,.8,24,30);
      const pos=upholstery.attributes.position;
      const width=.142, height=.166;
      for(let i=0;i<pos.count;i++){
        let x=pos.getX(i),y=pos.getY(i);
        x*=Math.sqrt(1-y*y/.32); y*=Math.sqrt(1-pos.getX(i)**2/.1682);
        const edge=Math.max(0,1-(x/.293)**2-(y/.405)**2);
        const u=x/width, v=y/height;
        const d=Math.abs(Math.sin(pi*(u+v))*Math.sin(pi*(u-v)));
        const z=(.059+.029*Math.sqrt(d))*Math.sqrt(edge);
        pos.setXYZ(i,x,y,z);
      }
      upholstery.computeVertexNormals();
      add(upholstery,velvet,0,backY,.121);
      for(let j=-4;j<=4;j++)for(let i=-3;i<=3;i++){
        if((i+j)%2!==0)continue;
        const x=i*width*.5,y=j*height*.5;
        const e=1-(x/.293)**2-(y/.405)**2;
        if(e>.18)disc(brass,x,y+backY,.126+.067*Math.sqrt(e),.011,.016,6);
      }
    } else if(kind==='clock'){
      box(ebony,0,.18,.253,.843,.36,.476);
      box(wood,0,.049,.251,.911,.094,.497);
      panel(0,.21,.485,.708,.197);
      box(wood,0,.376,.253,.875,.071,.469);
      box(ebony,0,.443,.256,.792,.071,.43);
      box(ebony,0,1.132,.135,.583,1.341,.205);
      box(glass,0,1.132,.234,.492,1.312,.029);
      for (const side of [-1,1]){
        box(wood,side*.275,1.117,.299,.067,1.306,.284);
        turn('stem',wood,side*.287,.46,.441,.047,1.324);
        box(brass,side*.225,1.123,.405,.008,1.301,.024);
        for(let i=0;i<2;i++){
          tube(brass,side*.107+i*.038,1.504,.313,.003,.59,5);
        }
        tube(brass,side*.107+.019,1.216,.314,.033,.257);
      }
      stick(brass,.018,0,1.832,.357,-.064,.785,.357);
      disc(ebony,-.064,.777,.369,.152,.048);
      disc(brass,-.064,.777,.392,.143,.024);
      oval(brass,-.064,.777,.397,.117,.117,.03);
      box(wood,0,1.789,.281,.781,.107,.486);
      box(ebony,0,2.13,.258,.727,.689,.425);
      disc(ebony,0,2.367,.278,.357,.432,32);
      for(const side of [-1,1]){
        turn('stem',wood,side*.343,1.795,.467,.044,.626,8);
        turn('crown',brass,side*.353,2.454,.378,.049,.161);
        box(wood,side*.341,2.443,.269,.112,.056,.499);
      }
      turn('crown',brass,0,2.708,.292,.062,.197);
      disc(wood,0,2.215,.475,.326,.059,40);
      disc(brass,0,2.215,.501,.291,.019,40);
      disc(ivory,0,2.215,.513,.264,.015,40);
      const numerals=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
      for(let n=0;n<60;n++){
        const a=n*tau/60;
        box(iron,.25*Math.sin(a),2.215+.25*Math.cos(a),.5216,n%5?.002:.005,n%5?.008:.015,.003).rotation.z=-a;
        if(n%5) continue;
        const letters=numerals[n/5];
        group(.206*Math.sin(a),2.215+.206*Math.cos(a),.523,()=>{
          for(let j=0;j<letters.length;j++){
            const x=.025*(j-(letters.length-1)/2),ch=letters[j];
            if(ch==='I')box(iron,x,0,0,.006,.046,.003);
            else for (const dir of [-1,1])stick(iron,.005,x+.009*dir,.023,0,ch==='V'?x:x-.009*dir,-.023,0,.003);
          }
        }).rotation.z=-a;
      }
      stick(iron,.013,-.011,2.21,.529,.152,2.352,.529,.006);
      stick(iron,.018,.014,2.206,.534,-.13,2.281,.534,.007);
      disc(brass,0,2.215,.544,.022,.021,12);
    } else if(kind==='piano'){
      box(ebony,0,.667,.185,1.54,1.216,.317);
      box(wood,0,.122,.202,1.6,.096,.338);
      box(ebony,0,.734,.346,1.54,.109,.581);
      panel(0,.439,.332,1.39,.416);
      for(const side of [-1,1]){
        turn('foot',ebony,side*.732,0,.161,.073,.174);
        turn('foot',ebony,side*.73,0,.571,.055,.136);
        turn('stem',wood,side*.73,.125,.571,.049,.577);
        box(wood,side*.737,.812,.444,.081,.084,.409);
        box(ebony,side*.736,.41,.161,.082,.635,.292);
        panel(side*.427,1.064,.336,.479,.333);
        box(wood,side*.722,1.051,.329,.065,.459,.072);
      }
      for(let i=-1;i<=1;i++){
        box(brass,i*.057,.073,.421,.027,.017,.118).rotation.x=-.15;
        oval(brass,i*.057,.079,.481,.019,.011,.037);
      }
      box(wood,0,.714,.609,1.529,.046,.084);
      box(brass,0,.74,.636,1.5,.006,.016);
      box(ebony,0,1.263,.213,1.61,.071,.381);
      box(wood,0,1.311,.218,1.653,.039,.393);
      box(brass,0,1.272,.407,1.571,.009,.01);
      box(velvet,0,.799,.381,1.393,.049,.021);
      const step=1.385/52;
      for(let i=0;i<52;i++){
        const x=(i-25.5)*step;
        if(i!==17&&i!==19&&i!==39)box(ivory,x,.788-random()*.003,.51,step-.0015,.026,.234);
        if(i<51 && (i+5)%7!==2 && (i+5)%7!==6)
          box(iron,x+step*.5,.816,.464,step*.52,.031,.142);
      }
      group(0,.899,.426,()=>{
        box(ebony,0,.118,-.013,.552,.299,.029);
        box(wood,0,-.012,.034,.631,.033,.082);
        for(const side of [-1,1]){
          box(ivory,side*.112,.134,.01,.22,.283,.012);
          for(let row=0;row<5;row++){
            for(let line=0;line<4;line++) box(iron,side*.112,.036+row*.046+line*.005,.017,.194,.0014,.0013);
            for(let note=0;note<8;note++)box(iron,side*.112-.084+note*.024,.04+row*.046+random()*.015,.018,.005,.011,.0015);
          }
        }
      }).rotation.x=-.135;
      candelabra(-.58,1.331,.209,3);
      papers(.305,1.331,.168);
    }
    return root;
  };
}
