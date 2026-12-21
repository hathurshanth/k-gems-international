// Both the live glass shader and the local, non-WebGL renders use these same
// facet planes. The points and facet normals come from the imported GLB mesh.
export const vertex = `
  varying vec3 localPos;
  varying vec3 face;
  varying vec3 eye;
  varying mat3 orientation;
  void main() {
    localPos = position;
    face = normal;
    eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;
    orientation = mat3(modelMatrix);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }
`;
export const studioLights = `
  // Small studio lights, white softboxes, dark flags and a cool horizon.
  float studio(vec3 s) {
    vec3 v = normalize(s);
    vec2 uv = vec2(atan(v.z,v.x),asin(clamp(v.y,-1.,1.)));
    float a = uv.x + .28*uv.y;
    float b = uv.y + .19*sin(3.*a);
    float strip = pow(max(0.,cos(a*11.+.3)),8.) * smoothstep(-.55,.28,b);
    float box = smoothstep(.63,.71,cos(a*5.4+.9)) * (1.-smoothstep(.18,.28,abs(b-.45)));
    float skylight = pow(max(v.y,0.),7.);
    float floorLight = pow(max(0.,-v.y),6.);
    float ring = exp(-400.*(b+.30)*(b+.30)) * (.55+.45*cos(17.*a));
    float bounce = pow(max(0.,cos(a*8.55+2.*b)),14.)*smoothstep(.1,.32,-b);
    float soft = .002+.073*pow(.5+.5*cos(a*4.-b*1.27),5.)+.02*(.5+v.y*.5);
    float shutters = smoothstep(.31,.39,cos(a*18.+b*6.))*.9+.10;
    float line=pow(max(0.,cos(a*15.-b*4.)),58.)*pow(.5+.5*sin(b*9.),2.);
    float flare = smoothstep(.82,.98,cos(b*39.+a*4.))*smoothstep(.4,.78,cos(a*15.+1.8));
    return soft+shutters*(1.8*strip+3.8*box+1.0*skylight+floorLight*.23+ring*2.4+bounce*1.28)+line*3.4+flare*1.2;
  }
  float panel(vec3 s) {
    vec3 d=normalize(s);
    float key=dot(d,normalize(vec3(-.64,.62,.44)));
    float rim=dot(d,normalize(vec3(.76,.28,-.53)));
    float fill=dot(d,normalize(vec3(-.92,-.21,-.1)));
    float z=dot(d,normalize(vec3(.27,.92,.3)));
    return 2.5*pow(max(key,0.),105.)+3.2*pow(max(rim,0.),112.)+2.*pow(max(fill,0.),85.)+1.7*pow(max(z,0.),120.);
  }
`;
export const fragment = `
  varying vec3 localPos;
  varying vec3 face;
  varying vec3 eye;
  varying mat3 orientation;
  uniform vec4 facets[64];
  uniform int total;
  uniform vec3 tint;
  uniform float ior;

${studioLights}
  void main() {
    vec3 n=normalize(face);
    vec3 incident=normalize(localPos-eye);
    vec3 r=refract(incident,n,1./ior);
    vec3 p=localPos+r*.001;
    vec3 energy=vec3(0.);
    float f0=pow((ior-1.)/(ior+1.),2.);
    float surface=mix(f0,1.,pow(1.-clamp(dot(n,-incident),0.,1.),5.));
    float path=0., power=1.-surface;
    // For a convex cut the first exiting supporting plane is the next facet.
    // Per-ray offsets avoid surface acne on the girdle and at the culet.
    for(int j=0;j<6;j++) {
      float hit=1e3;
      vec3 normal=vec3(0.,1.,0.);
      for(int i=0;i<64;i++) {
        if(i>=total) break;
        vec4 f=facets[i];
        float angle=dot(r,f.xyz);
        float dist=(f.w-dot(p,f.xyz))/max(.00001,angle);
        if(angle>.0001&&dist>.0001&&dist<hit) {hit=dist;normal=f.xyz;}
      }
      if(hit>10.) break;
      path+=hit;
      p+=r*hit;
      vec3 outRay=refract(r,-normal,ior);
      float exitFraction=dot(outRay,outRay)>.0001 ? (1.-f0)*(1.-pow(1.-clamp(dot(outRay,normal),0.,1.),5.)) : 0.;
      if(exitFraction>0.) {
        vec3 light=orientation*outRay;
        float lum=studio(light)+panel(light)*.9;
        vec3 dye=pow(tint,vec3(.63+path*.27));
        energy+=power*exitFraction*(dye*lum+dye*dye*.012);
      }
      power*=1.-exitFraction;
      r=reflect(r,normal);
      p+=.001*r;
      if(power<.028) break;
    }
    energy+=power*.26*pow(tint,vec3(1.42))*studio(orientation*r);
    vec3 viewReflection=orientation*reflect(incident,n);
    float gloss=studio(viewReflection)+2.4*panel(viewReflection);
    vec3 c=energy*1.18+vec3(1.,.99,.97)*gloss*surface;
    c=clamp(1.12*(1.-exp(-1.38*c))-.008,0.,1.);
    gl_FragColor=vec4(pow(c,vec3(.454545)),1.);
  }
`;
