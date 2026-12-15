using System;
using System.Drawing;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;

class SmartTrash : Form {
    [DllImport("kernel32", CharSet=CharSet.Unicode)] static extern bool SetDllDirectory(string path);
    [DllImport("python312.dll", CallingConvention=CallingConvention.Cdecl)] static extern void Py_SetPath(IntPtr path);
    [DllImport("python312.dll", CallingConvention=CallingConvention.Cdecl)] static extern void Py_SetPythonHome(IntPtr path);
    [DllImport("python312.dll", CallingConvention=CallingConvention.Cdecl)] static extern void Py_InitializeEx(int signals);
    [DllImport("python312.dll", CallingConvention=CallingConvention.Cdecl)] static extern IntPtr PyImport_ImportModule([MarshalAs(UnmanagedType.LPStr)]string name);
    [DllImport("python312.dll", CallingConvention=CallingConvention.Cdecl)] static extern int Py_FinalizeEx();

    static readonly string root=AppDomain.CurrentDomain.BaseDirectory;
    static readonly string rt=Path.Combine(root,"runtime");
    const string url="http://127.0.0.1:5050/";
    readonly Color mint=Color.FromArgb(70,223,189);
    Label status,info;
    Button open;
    bool ready=false,stopping=false,owns=false;
    volatile bool done=false;
    volatile string error="";
    System.Windows.Forms.Timer timer=new System.Windows.Forms.Timer();
    public class State {
        public bool smarttrash{get;set;}
        public bool connected{get;set;}
        public bool cloud{get;set;}
        public string[] states{get;set;}
        public int[] total{get;set;}
    }
    static State Read(){
        try{
            var req=(HttpWebRequest)WebRequest.Create(url+"status");
            req.Proxy=null;req.Timeout=750;req.ReadWriteTimeout=750;req.KeepAlive=false;req.AllowAutoRedirect=false;
            using(var res=req.GetResponse())using(var r=new StreamReader(res.GetResponseStream())){
                var s=new JavaScriptSerializer().Deserialize<State>(r.ReadToEnd());
                if(s!=null && s.smarttrash && s.cloud)return s;
            }
        }catch{}
        return null;
    }
    void Run(){
        try{
            Py_SetPythonHome(Marshal.StringToHGlobalUni(rt));
            Py_SetPath(Marshal.StringToHGlobalUni(String.Join(";",new string[]{root,Path.Combine(root,".packages"),Path.Combine(rt,"Lib"),Path.Combine(rt,"DLLs"),rt})));
            Py_InitializeEx(0);
            if(PyImport_ImportModule("desktop")==IntPtr.Zero)error="Modul aplikasi tidak dapat dimuat.";
            Py_FinalizeEx();
        }catch(Exception ex){error=ex.Message;}
        finally{done=true;}
    }
    Label Line(int y,int h,string t,float size,Color color,bool bold){
        Label l=new Label{Text=t,Left=24,Top=y,Width=440,Height=h,ForeColor=color,Font=new Font("Segoe UI",size,bold?FontStyle.Bold:FontStyle.Regular)};
        Controls.Add(l);return l;
    }
    Button ActionButton(int x,int w,string text,bool primary){
        Button b=new Button{Left=x,Top=189,Width=w,Height=40,Text=text,FlatStyle=FlatStyle.Flat,BackColor=primary?mint:Color.FromArgb(40,46,58),ForeColor=primary?Color.FromArgb(10,30,29):Color.White,Font=new Font("Segoe UI",10,FontStyle.Bold),Cursor=Cursors.Hand};
        b.FlatAppearance.BorderSize=0;
        Controls.Add(b);return b;
    }
    static void Website(){
        string brave=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"BraveSoftware","Brave-Browser","Application","brave.exe");
        if(File.Exists(brave))System.Diagnostics.Process.Start(brave,url);
        else System.Diagnostics.Process.Start(url);
    }
    void RefreshStatus(){
        if(stopping){
            if(done){timer.Stop();Close();}
            return;
        }
        var s=Read();
        if(s!=null){
            status.Text=s.connected?"EMQX Cloud terhubung   ·   TLS":"Menghubungkan ke EMQX Cloud…";
            status.ForeColor=s.connected?mint:Color.Khaki;
            int n=0;
            foreach(var item in s.states)if(item!="wait" && item!="off")n++;
            info.Text=n+" dari 2 sensor aktif     ·     "+(s.total[0]+s.total[1])+" pesan diterima\r\n"+url;
            open.Enabled=true;
            if(!ready){ready=true;}
        } else if(done) {
            status.Text="Server berhenti";status.ForeColor=Color.Khaki;open.Enabled=false;
            info.Text=error.Length==0?"Periksa server.log di folder aplikasi.":error;
        }
    }
    SmartTrash(){
        Text="Smart Trash — Server MQTT";ClientSize=new Size(486,258);
        BackColor=Color.FromArgb(18,23,31);StartPosition=FormStartPosition.CenterScreen;
        MaximizeBox=false;FormBorderStyle=FormBorderStyle.FixedSingle;
        Line(18,45,"Smart Trash",20,Color.White,true);
        status=Line(69,30,"Menyiapkan server…",12,mint,true);
        info=Line(105,60,"Website lokal dan dua sensor ESP32-C3",11,Color.LightGray,false);
        open=ActionButton(24,195,"Buka dashboard",true);open.Enabled=false;
        open.Click+=delegate{Website();};
        var quit=ActionButton(237,222,"Hentikan server",false);
        quit.Click+=delegate{Close();};
        Shown+=delegate{
            if(Read()!=null){Website();Close();return;}
            owns=true;
            new Thread(Run){IsBackground=true}.Start();
            timer.Interval=1100;
            timer.Tick+=delegate{RefreshStatus();};
            timer.Start();
        };
        FormClosing+=delegate(object sender,FormClosingEventArgs e){
            if(owns&&!done&&!stopping){
                e.Cancel=true;stopping=true;status.Text="Menghentikan server…";
                File.WriteAllText(Path.Combine(root,".stop-sensor"),"");
            }
        };
    }
    [STAThread] static void Main(){
        Directory.SetCurrentDirectory(root);
        SetDllDirectory(rt);
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new SmartTrash());
    }
}
