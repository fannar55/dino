import * as T from 'three';
const { PI, sin, cos } = Math;

export function goldStar() {
  const facets=[], colours=[];
  const tip=(i,r,z)=>{
    const a=PI*i/5;
    const size=r*(i%2 ? .51 : 1);
    return [sin(a)*size,cos(a)*size,z];
  };
  function face(a,b,c,hex){
    facets.push(...a,...b,...c);
    const colour=new T.Color(hex).toArray();
    colours.push(...colour,...colour,...colour);
  }
  for(let i=0;i<10;i++){
    const a=tip(i,1,0),b=tip(i+1,1,0),c=tip(i,.83,.08),d=tip(i+1,.83,.08);
    face(a,c,b,0xe47516);
    face(b,c,d,0xffb521);
    face(c,[0,0,.37],d,i%2?0xffd12d:0xfff69e);
    face(tip(i,.53,.23),[0,0,.39],tip(i+1,.53,.23),0xfffce1);
  }
  const gem=new T.BufferGeometry();
  gem.setAttribute('position',new T.Float32BufferAttribute(facets,3));
  gem.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  return new T.Mesh(gem,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,fog:false}));
}
