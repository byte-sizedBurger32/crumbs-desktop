using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using System.Speech.Synthesis;
using Windows.Foundation;
using Windows.Media.Control;
using Windows.UI.Notifications;
using Windows.Data.Xml.Dom;

// Runs out of process with hidden standard I/O. Playback remains scoped to the selected media session; volume controls the default Windows output.
class WindowsBridge {
    const string AppId = "local.crumbs.desktop";
    static readonly object OutputLock = new object();
    static readonly JavaScriptSerializer Json = new JavaScriptSerializer();
    static GlobalSystemMediaTransportControlsSessionManager Manager;
    static readonly Dictionary<string,GlobalSystemMediaTransportControlsSession> Sessions = new Dictionary<string,GlobalSystemMediaTransportControlsSession>();
    static readonly Dictionary<string,ToastNotification> Toasts = new Dictionary<string,ToastNotification>();
    static string MediaError = "";
    [DllImport("shell32.dll")] static extern int SHQueryUserNotificationState(out int state);
    static string UserNotificationState(){int state;if(SHQueryUserNotificationState(out state)!=0)return "Unknown";string[] names={"Unknown","NotPresent","Busy","FullScreen","Presentation","AcceptsNotifications","QuietTime","App"};return state>=0&&state<names.Length?names[state]:"Unknown";}
    [StructLayout(LayoutKind.Sequential)] struct Rect {public int Left,Top,Right,Bottom;}
    [StructLayout(LayoutKind.Sequential)] struct MonitorInfo {public int Size;public Rect Monitor,Work;public uint Flags;}
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr window,out Rect rect);
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr window);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr window,uint flags);
    [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr monitor,ref MonitorInfo info);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr window,System.Text.StringBuilder name,int length);
    // Reads only the foreground window's size and class; window titles and contents are never read.
    static bool FullScreen() {
        string state=UserNotificationState();if(state=="FullScreen"||state=="Presentation"||state=="Busy"||state=="App")return true;
        var window=GetForegroundWindow();if(window==IntPtr.Zero||IsZoomed(window))return false;
        var name=new System.Text.StringBuilder(64);GetClassName(window,name,name.Capacity);
        if(new [] {"Progman","WorkerW","Shell_TrayWnd","XamlExplorerHostIslandWindow","MultitaskingViewFrame","ForegroundStaging"}.Contains(name.ToString()))return false;
        // Compare physical pixels, or scaled displays report mismatched sizes.
        try{SetThreadDpiAwarenessContext(new IntPtr(-4));}catch(EntryPointNotFoundException){}
        Rect rect;var info=new MonitorInfo();info.Size=Marshal.SizeOf(typeof(MonitorInfo));
        if(!GetWindowRect(window,out rect)||!GetMonitorInfo(MonitorFromWindow(window,2),ref info))return false;
        return rect.Left<=info.Monitor.Left&&rect.Top<=info.Monitor.Top&&rect.Right>=info.Monitor.Right&&rect.Bottom>=info.Monitor.Bottom;
    }
    static T Await<T>(IAsyncOperation<T> op) {
        var watch = Stopwatch.StartNew();
        try {while(op.Status==AsyncStatus.Started) { if(watch.ElapsedMilliseconds>5000) {op.Cancel();throw new TimeoutException("Windows media request timed out.");} Thread.Sleep(10); }
        return op.GetResults();}finally{op.Close();}
    }
    static void Write(object value) {lock(OutputLock)Console.WriteLine(Json.Serialize(value));}
    static string Text(string value) {return (value ?? "").Length>512 ? value.Substring(0,512) : value ?? "";}
    static string[] Processes(string source) {
        string value=source.ToLowerInvariant();
        foreach(string browser in new [] {"brave","chrome","msedge","firefox","vivaldi","opera"})if(Regex.IsMatch(value,@"(^|[\\!])"+browser+@"(\.exe)?($|[._-])"))return new[]{browser};
        foreach(string player in new [] {"spotify","vlc","musicbee","foobar2000","potplayer","mpv","itunes","tidal","deezer","amazonmusic","applemusic","wmplayer"})if(Regex.IsMatch(value,@"(^|[\\!])"+player+@"(\.exe)?($|[._-])"))return new[]{player};
        if(value.StartsWith("spotifyab.spotifymusic_"))return new[]{"spotify"};
        if(value.StartsWith("appleinc.applemusic"))return new[]{"AppleMusic"};
        if(value.StartsWith("microsoft.zunemusic_")||value.StartsWith("microsoft.windowsmediaplayer_")||value=="microsoft.media.player")return new[]{"Music.UI","Microsoft.Media.Player","wmplayer"};
        return new string[0];
    }
    static string SourceName(string source) {var names=Processes(source);return names.Length==0?"Media":names[0]=="msedge"?"Edge":names[0]=="Music.UI"?"Media Player":char.ToUpper(names[0][0])+names[0].Substring(1);}
    static object Poll() {
        var result=new List<object>();Sessions.Clear();
        if(Manager==null) {try{Manager=Await(GlobalSystemMediaTransportControlsSessionManager.RequestAsync());MediaError="";}catch(Exception e){MediaError=e.Message;}}
        if(Manager!=null)foreach(var session in Manager.GetSessions().Take(16)) {
            string source=session.SourceAppUserModelId;var processes=Processes(source);if(processes.Length==0)continue;
            try {
                var info=session.GetPlaybackInfo();var status=info.PlaybackStatus;
                if(status!=GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing && status!=GlobalSystemMediaTransportControlsSessionPlaybackStatus.Paused)continue;
                var media=Await(session.TryGetMediaPropertiesAsync());if(string.IsNullOrWhiteSpace(media.Title))continue;
                var controls=info.Controls;string id=source+"|"+session.GetHashCode();Sessions[id]=session;
                result.Add(new {id=id,source=SourceName(source),title=Text(media.Title),artist=Text(media.Artist),playing=status==GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing,
                    canPlay=controls.IsPlayEnabled,canPause=controls.IsPauseEnabled,canNext=controls.IsNextEnabled,canPrevious=controls.IsPreviousEnabled});
            }catch { }
        }
        return new {ready=true,sessions=result,error=MediaError};
    }
    static object Control(Dictionary<string,object> request) {
        string id=Convert.ToString(request["sessionId"]),action=Convert.ToString(request["action"]);GlobalSystemMediaTransportControlsSession session;
        if(!Sessions.TryGetValue(id,out session)||Processes(session.SourceAppUserModelId).Length==0)throw new Exception("That media session is no longer available.");
        var controls=session.GetPlaybackInfo().Controls;bool ok=false;
        if(action=="play"&&controls.IsPlayEnabled)ok=Await(session.TryPlayAsync());
        else if(action=="pause"&&controls.IsPauseEnabled)ok=Await(session.TryPauseAsync());
        else if(action=="next"&&controls.IsNextEnabled)ok=Await(session.TrySkipNextAsync());
        else if(action=="previous"&&controls.IsPreviousEnabled)ok=Await(session.TrySkipPreviousAsync());
        if(!ok)throw new Exception("This media app could not perform that action.");
        return Poll();
    }
    static int NotificationDuration(){try{return Math.Max(8000,Math.Min(300000,Convert.ToInt32(Microsoft.Win32.Registry.GetValue(@"HKEY_CURRENT_USER\Control Panel\Accessibility","MessageDuration",5))*1000));}catch{return 8000;}}
    static void ShowToast(string key,string content,bool historyOnly) {
        var notifier=ToastNotificationManager.CreateToastNotifier(AppId);
        if(notifier.Setting!=NotificationSetting.Enabled)throw new Exception("Windows has disabled notifications for Crumbs: "+notifier.Setting);
        var document=new XmlDocument();document.LoadXml(content);
        var toast=new ToastNotification(document);toast.Tag=key.Substring(0,Math.Min(16,key.Length));toast.Group="CrumbsTasks";toast.SuppressPopup=historyOnly;var shown=Stopwatch.StartNew();Timer timer=null;bool automatic=false;
        toast.ExpirationTime=DateTimeOffset.Now.AddDays(1);
        toast.Activated+=(sender,args)=>{if(timer!=null)timer.Dispose();var activation=args as ToastActivatedEventArgs;Write(new {kind="notificationClick",key=key,arguments=activation==null?"":activation.Arguments});};
        toast.Dismissed+=(sender,args)=>{if(automatic)return;if(args.Reason==ToastDismissalReason.TimedOut){Write(new {kind="notificationDismissed",key=key,reason=args.Reason.ToString(),elapsedMs=shown.ElapsedMilliseconds,userState=UserNotificationState()});return;}if(timer!=null)timer.Dispose();lock(Toasts)Toasts.Remove(key);Write(new {kind="notificationClosed",key=key,reason=args.Reason.ToString(),elapsedMs=shown.ElapsedMilliseconds,userState=UserNotificationState()});};
        toast.Failed+=(sender,args)=>{if(timer!=null)timer.Dispose();lock(Toasts)Toasts.Remove(key);Write(new {kind="notificationFailed",key=key,error=args.ErrorCode.Message});};
        lock(Toasts)Toasts[key]=toast;notifier.Show(toast);
        if(!historyOnly && document.DocumentElement.GetAttribute("scenario")=="reminder")timer=new Timer(state=>{
            lock(Toasts){ToastNotification current;if(!Toasts.TryGetValue(key,out current)||!Object.ReferenceEquals(current,toast))return;automatic=true;}
            try{
                notifier.Hide(toast);
                var saved=new XmlDocument();saved.LoadXml(content);saved.DocumentElement.RemoveAttribute("scenario");
                var audio=saved.GetElementsByTagName("audio");if(audio.Count>0){var element=(XmlElement)audio.Item(0);element.RemoveAttribute("src");element.RemoveAttribute("loop");element.SetAttribute("silent","true");}
                lock(Toasts){ToastNotification current;if(Toasts.TryGetValue(key,out current)&&Object.ReferenceEquals(current,toast))ShowToast(key,saved.GetXml(),true);}
                Write(new {kind="notificationDismissed",key=key,reason="Automatic",elapsedMs=shown.ElapsedMilliseconds,userState=UserNotificationState()});
            }catch(Exception error){Write(new {kind="notificationFailed",key=key,error=error.Message});}finally{if(timer!=null)timer.Dispose();}
        },null,NotificationDuration(),Timeout.Infinite);
    }
    static object Notify(Dictionary<string,object> request) {
        string key=Convert.ToString(request["key"]);ShowToast(key,Convert.ToString(request["xml"]),false);
        return new {accepted=true,setting="Enabled",suppressPopup=false,userState=UserNotificationState()};
    }
    // Held until it finishes, so clean-up during other requests cannot cut the voice off.
    // The line is upbeat: a quick "Hey!", a short pause, then a rising, faster delivery (the installed voices cannot sound fully natural).
    static SpeechSynthesizer Speaking;
    static object Speak(Dictionary<string,object> request) {
        string gender=Convert.ToString(request["voice"]);if(gender!="female"&&gender!="male")throw new Exception("Choose a female or male reminder voice.");
        var speaker=new SpeechSynthesizer();
        try {
            speaker.SetOutputToDefaultAudioDevice();
            var preferred=speaker.GetInstalledVoices().Where(v=>v.Enabled&&v.VoiceInfo.Gender==(gender=="female"?VoiceGender.Female:VoiceGender.Male)).FirstOrDefault();
            if(preferred!=null)speaker.SelectVoice(preferred.VoiceInfo.Name);
            speaker.Rate=0;speaker.Volume=100;string name=speaker.Voice.Name;
            Speaking=speaker;speaker.SpeakCompleted+=(sender,args)=>{if(Object.ReferenceEquals(Speaking,speaker))Speaking=null;speaker.Dispose();};
            speaker.SpeakSsmlAsync("<speak version=\"1.0\" xmlns=\"http://www.w3.org/2001/10/synthesis\" xml:lang=\""+speaker.Voice.Culture.Name+"\"><prosody rate=\"+20%\" pitch=\"+18%\" volume=\"loud\">Hey!</prosody><break time=\"150ms\"/><prosody rate=\"+12%\" pitch=\"+12%\" volume=\"loud\" contour=\"(0%,+0%) (55%,+10%) (100%,+25%)\">You have crumbs <emphasis level=\"strong\">on your desktop!</emphasis></prosody></speak>");return new {voice=name,requestedGenderAvailable=preferred!=null};
        }catch {speaker.Dispose();throw;}
    }
    [MTAThread] static void Main() {
        Console.InputEncoding=System.Text.Encoding.UTF8;Console.OutputEncoding=new System.Text.UTF8Encoding(false);
        string line;while((line=Console.ReadLine())!=null) {
            object id=null;
            try {
                if(line.Length>32768)throw new Exception("Oversized Windows request.");
                Dictionary<string,object> request;lock(OutputLock)request=Json.Deserialize<Dictionary<string,object>>(line);id=request["id"];string type=Convert.ToString(request["type"]);object result;
                if(type=="poll")result=Poll();
                else if(type=="media")result=Control(request);
                else if(type=="volume") {
                    int? level=null;bool? muted=null;
                    if(request.ContainsKey("value")){if(!(request["value"] is int)||(int)request["value"]<0||(int)request["value"]>100)throw new Exception("Choose a volume from 0 to 100.");level=(int)request["value"];}
                    if(request.ContainsKey("muted")){if(!(request["muted"] is bool))throw new Exception("Invalid mute state.");muted=(bool)request["muted"];}
                    result=new {ready=true,systemVolume=SystemAudio.Volume(level,muted)};
                }
                else if(type=="notify")result=Notify(request);
                else if(type=="speak")result=Speak(request);
                else if(type=="fullscreen")result=new {fullScreen=FullScreen()};
                else if(type=="notification-state")result=new {userState=UserNotificationState(),setting=ToastNotificationManager.CreateToastNotifier(AppId).Setting.ToString(),historyCount=ToastNotificationManager.History.GetHistory(AppId).Count};
                else if(type=="cancel") {string key=Convert.ToString(request["key"]);lock(Toasts) {ToastNotification toast;if(Toasts.TryGetValue(key,out toast)){ToastNotificationManager.CreateToastNotifier(AppId).Hide(toast);Toasts.Remove(key);}}result=new {ok=true};}
                else if(type=="quit")return;
                else throw new Exception("Unknown Windows request.");
                Write(new {id=id,ok=true,result=result});
            }catch(Exception error){Write(new {id=id,ok=false,error=error.Message});}
        }
    }
}

static class SystemAudio {
    public static object Volume(int? value,bool? mute) {
        IMMDeviceEnumerator enumerator=null;IMMDevice device=null;object endpointObject=null;
        try {
            enumerator=(IMMDeviceEnumerator)new DeviceEnumerator();Marshal.ThrowExceptionForHR(enumerator.GetDefaultAudioEndpoint(0,0,out device));
            var iid=typeof(IAudioEndpointVolume).GUID;Marshal.ThrowExceptionForHR(device.Activate(ref iid,23,IntPtr.Zero,out endpointObject));
            var endpoint=(IAudioEndpointVolume)endpointObject;var context=Guid.Empty;
            if(value.HasValue)Marshal.ThrowExceptionForHR(endpoint.SetMasterVolumeLevelScalar(value.Value/100f,ref context));
            if(mute.HasValue)Marshal.ThrowExceptionForHR(endpoint.SetMute(mute.Value,ref context));
            else if(value.HasValue && value.Value>0)Marshal.ThrowExceptionForHR(endpoint.SetMute(false,ref context));
            float level;bool muted;string deviceId;
            Marshal.ThrowExceptionForHR(endpoint.GetMasterVolumeLevelScalar(out level));Marshal.ThrowExceptionForHR(endpoint.GetMute(out muted));Marshal.ThrowExceptionForHR(device.GetId(out deviceId));
            return new {level=(int)Math.Round(level*100),muted=muted,deviceId=deviceId};
        }finally {
            if(endpointObject!=null)Marshal.ReleaseComObject(endpointObject);if(device!=null)Marshal.ReleaseComObject(device);if(enumerator!=null)Marshal.ReleaseComObject(enumerator);
        }
    }
}
[ComImport,Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class DeviceEnumerator { }
[ComImport,Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IMMDeviceEnumerator {
    [PreserveSig]int EnumAudioEndpoints(int flow,int state,out IntPtr devices);
    [PreserveSig]int GetDefaultAudioEndpoint(int flow,int role,out IMMDevice device);
}
[ComImport,Guid("D666063F-1587-4E43-81F1-B948E807363F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IMMDevice {
    [PreserveSig]int Activate(ref Guid iid,int context,IntPtr parameters,[MarshalAs(UnmanagedType.IUnknown)]out object result);
    [PreserveSig]int OpenPropertyStore(int access,out IntPtr properties);
    [PreserveSig]int GetId([MarshalAs(UnmanagedType.LPWStr)]out string id);
}
[ComImport,Guid("5CDF2C82-841E-4546-9722-0CF74078229A"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IAudioEndpointVolume {
    [PreserveSig]int RegisterControlChangeNotify(IntPtr notify);[PreserveSig]int UnregisterControlChangeNotify(IntPtr notify);
    [PreserveSig]int GetChannelCount(out uint count);
    [PreserveSig]int SetMasterVolumeLevel(float level,ref Guid context);[PreserveSig]int SetMasterVolumeLevelScalar(float level,ref Guid context);
    [PreserveSig]int GetMasterVolumeLevel(out float level);[PreserveSig]int GetMasterVolumeLevelScalar(out float level);
    [PreserveSig]int SetChannelVolumeLevel(uint channel,float level,ref Guid context);[PreserveSig]int SetChannelVolumeLevelScalar(uint channel,float level,ref Guid context);
    [PreserveSig]int GetChannelVolumeLevel(uint channel,out float level);[PreserveSig]int GetChannelVolumeLevelScalar(uint channel,out float level);
    [PreserveSig]int SetMute([MarshalAs(UnmanagedType.Bool)]bool mute,ref Guid context);[PreserveSig]int GetMute([MarshalAs(UnmanagedType.Bool)]out bool mute);
}
