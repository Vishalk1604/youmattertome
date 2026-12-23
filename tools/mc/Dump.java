import java.lang.reflect.*; import java.util.*; import java.io.*;
public class Dump { // prints every entity model layer the game knows: parts, poses and textured boxes
  static Object get(Object o,String n) throws Exception { for(Class<?> c=o.getClass();c!=null;c=c.getSuperclass()) try{ Field f=c.getDeclaredField(n); f.setAccessible(true); return f.get(o);}catch(NoSuchFieldException e){} return null; }
  static String fields(Class<?> c){ StringBuilder b=new StringBuilder(c.getName()+": "); for(Field f:c.getDeclaredFields()) b.append(f.getType().getSimpleName()+" "+f.getName()+", "); return b.toString(); }
  static String n(Object v){ double d=((Number)v).doubleValue(); d=Math.round(d*1e5)/1e5; return d==Math.rint(d)?String.valueOf((long)d):String.valueOf(d); }
  static Object call(Object o,String n) throws Exception { for(Class<?> c=o.getClass();c!=null;c=c.getSuperclass()) try{ Method m=c.getDeclaredMethod(n); m.setAccessible(true); return m.invoke(o);}catch(NoSuchMethodException e){} throw new Exception("no "+n+" in "+o.getClass()); }
  static void part(StringBuilder b,Object p) throws Exception {
    b.append("{\"p\":["); String[] k={"x","y","z","xRot","yRot","zRot","xScale","yScale","zScale"}; for(int i=0;i<9;i++) b.append(i>0?",":"").append(n(get(p,k[i]))); b.append("]");
    List<?> cs=(List<?>)get(p,"cubes"); if(!cs.isEmpty()){ b.append(",\"q\":["); boolean first=true;
      for(Object c:cs) for(Object q:(Object[])get(c,"polygons")) { if(q==null) continue; b.append(first?"[":",["); first=false; boolean f=true; for(Object v:(Object[])get(q,"vertices")){ Object pos=get(v,"pos"); double x,y,z; if(pos!=null){ x=((Number)call(pos,"x")).doubleValue(); y=((Number)call(pos,"y")).doubleValue(); z=((Number)call(pos,"z")).doubleValue(); } else { x=((Number)get(v,"x")).doubleValue(); y=((Number)get(v,"y")).doubleValue(); z=((Number)get(v,"z")).doubleValue(); }
            b.append(f?"":",").append(n(x)).append(",").append(n(y)).append(",").append(n(z)).append(",").append(n(get(v,"u"))).append(",").append(n(get(v,"v"))); f=false; } b.append("]"); } b.append("]"); }
    Map<?,?> ch=(Map<?,?>)get(p,"children"); if(!ch.isEmpty()){ b.append(",\"c\":{"); boolean f=true; for(Map.Entry<?,?> e:ch.entrySet()){ b.append(f?"":",").append("\""+e.getKey()+"\":"); f=false; part(b,e.getValue()); } b.append("}"); } b.append("}");
  }
  public static void main(String[] a) throws Exception {
    try{ Class.forName("net.minecraft.SharedConstants").getMethod("tryDetectVersion").invoke(null); Class.forName("net.minecraft.server.Bootstrap").getMethod("bootStrap").invoke(null);}catch(Throwable t){ System.err.println("bootstrap: "+t); }
    Map<?,?> m=(Map<?,?>)Class.forName("net.minecraft.client.model.geom.LayerDefinitions").getMethod("createRoots").invoke(null); StringBuilder b=new StringBuilder("{"); boolean f=true; int bad=0;
    for(Map.Entry<?,?> e:m.entrySet()){ int at=b.length(); try{ b.append(f?"":",\n").append("\""+e.getKey().toString().replace("minecraft:","")+"\":"); Object root=call(e.getValue(),"bakeRoot"); part(b,root); f=false; }catch(Throwable t){ b.setLength(at); if(bad++<3){ System.err.println(e.getKey()+" "+t); } } }
    b.append("}"); try(Writer w=new OutputStreamWriter(new FileOutputStream(a[0]),"UTF-8")){ w.write(b.toString()); } System.err.println(m.size()+" layers, failed "+bad+", "+b.length()+" chars");
    if(bad>0){ Object r=call(m.values().iterator().next(),"bakeRoot"); System.err.println(fields(r.getClass())); }
  }
}
