using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using Windows.Foundation;
using Windows.Media.Control;
using Windows.UI.Notifications;
using Windows.Data.Xml.Dom;

// Runs out of process with hidden standard I/O. No global media keys or master-volume writes.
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
                    canPlay=controls.IsPlayEnabled,canPause=controls.IsPauseEnabled,canNext=controls.IsNextEnabled,canPrevious=controls.IsPreviousEnabled,volume=Audio.Volume(processes,null)});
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
        else if(action=="volume") {int volume=Convert.ToInt32(request["value"]);if(volume<0||volume>100)throw new Exception("Invalid volume.");ok=Audio.Volume(Processes(session.SourceAppUserModelId),volume).HasValue;}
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
        string state=UserNotificationState();if(state!="AcceptsNotifications"&&state!="Unknown")return new {accepted=false,deferred=true,userState=state};
        string key=Convert.ToString(request["key"]);ShowToast(key,Convert.ToString(request["xml"]),false);
        return new {accepted=true,setting="Enabled",suppressPopup=false,userState=UserNotificationState()};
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
                else if(type=="notify")result=Notify(request);
                else if(type=="notification-state")result=new {userState=UserNotificationState(),setting=ToastNotificationManager.CreateToastNotifier(AppId).Setting.ToString(),historyCount=ToastNotificationManager.History.GetHistory(AppId).Count};
                else if(type=="cancel") {string key=Convert.ToString(request["key"]);lock(Toasts) {ToastNotification toast;if(Toasts.TryGetValue(key,out toast)){ToastNotificationManager.CreateToastNotifier(AppId).Hide(toast);Toasts.Remove(key);}}result=new {ok=true};}
                else if(type=="quit")return;
                else throw new Exception("Unknown Windows request.");
                Write(new {id=id,ok=true,result=result});
            }catch(Exception error){Write(new {id=id,ok=false,error=error.Message});}
        }
    }
}

static class Audio {
    public static int? Volume(string[] processNames,int? value) {
        IMMDeviceEnumerator enumerator=null;IMMDevice device=null;object managerObject=null;IAudioSessionEnumerator sessions=null;int? current=null;bool changed=false;
        try {
            enumerator=(IMMDeviceEnumerator)new DeviceEnumerator();Marshal.ThrowExceptionForHR(enumerator.GetDefaultAudioEndpoint(0,1,out device));
            var iid=typeof(IAudioSessionManager2).GUID;Marshal.ThrowExceptionForHR(device.Activate(ref iid,23,IntPtr.Zero,out managerObject));
            Marshal.ThrowExceptionForHR(((IAudioSessionManager2)managerObject).GetSessionEnumerator(out sessions));int count;sessions.GetCount(out count);
            for(int i=0;i<count;i++) {
                IAudioSessionControl control=null;
                try {
                    sessions.GetSession(i,out control);var details=(IAudioSessionControl2)control;uint pid;details.GetProcessId(out pid);if(pid==0)continue;
                    string name;using(var process=Process.GetProcessById((int)pid))name=process.ProcessName;
                    if(!processNames.Any(allowed=>string.Equals(allowed,name,StringComparison.OrdinalIgnoreCase)))continue;
                    var volume=(ISimpleAudioVolume)control;float level;bool muted;Marshal.ThrowExceptionForHR(volume.GetMasterVolume(out level));Marshal.ThrowExceptionForHR(volume.GetMute(out muted));
                    if(!current.HasValue)current=muted?0:(int)Math.Round(level*100);
                    if(value.HasValue){var context=Guid.Empty;Marshal.ThrowExceptionForHR(volume.SetMasterVolume(value.Value/100f,ref context));if(value.Value>0)volume.SetMute(false,ref context);current=value;changed=true;}
                }catch { }finally{if(control!=null)Marshal.ReleaseComObject(control);}
            }
        }catch { }finally {if(sessions!=null)Marshal.ReleaseComObject(sessions);if(managerObject!=null)Marshal.ReleaseComObject(managerObject);if(device!=null)Marshal.ReleaseComObject(device);if(enumerator!=null)Marshal.ReleaseComObject(enumerator);}
        return value.HasValue&&!changed ? null : current;
    }
}
[ComImport,Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class DeviceEnumerator { }
[ComImport,Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IMMDeviceEnumerator {
    [PreserveSig]int EnumAudioEndpoints(int flow,int state,out IntPtr devices);
    [PreserveSig]int GetDefaultAudioEndpoint(int flow,int role,out IMMDevice device);
}
[ComImport,Guid("D666063F-1587-4E43-81F1-B948E807363F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IMMDevice {
    [PreserveSig]int Activate(ref Guid iid,int context,IntPtr parameters,[MarshalAs(UnmanagedType.IUnknown)]out object result);
}
[ComImport,Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IAudioSessionManager2 {
    [PreserveSig]int GetAudioSessionControl(IntPtr id,int flags,out IntPtr control);
    [PreserveSig]int GetSimpleAudioVolume(IntPtr id,int flags,out IntPtr volume);
    [PreserveSig]int GetSessionEnumerator(out IAudioSessionEnumerator sessions);
}
[ComImport,Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IAudioSessionEnumerator {
    [PreserveSig]int GetCount(out int count);[PreserveSig]int GetSession(int index,out IAudioSessionControl session);
}
[ComImport,Guid("F4B1A599-7266-4319-A8CA-E70ACB11E8CD"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IAudioSessionControl {
    [PreserveSig]int GetState(out int state);
    [PreserveSig]int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)]out string name);
    [PreserveSig]int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)]string name,ref Guid context);
    [PreserveSig]int GetIconPath([MarshalAs(UnmanagedType.LPWStr)]out string path);
    [PreserveSig]int SetIconPath([MarshalAs(UnmanagedType.LPWStr)]string path,ref Guid context);
    [PreserveSig]int GetGroupingParam(out Guid grouping);[PreserveSig]int SetGroupingParam(ref Guid grouping,ref Guid context);
    [PreserveSig]int RegisterAudioSessionNotification(IntPtr client);[PreserveSig]int UnregisterAudioSessionNotification(IntPtr client);
}
[ComImport,Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IAudioSessionControl2 {
    [PreserveSig]int GetState(out int state);[PreserveSig]int GetDisplayName([MarshalAs(UnmanagedType.LPWStr)]out string name);
    [PreserveSig]int SetDisplayName([MarshalAs(UnmanagedType.LPWStr)]string name,ref Guid context);
    [PreserveSig]int GetIconPath([MarshalAs(UnmanagedType.LPWStr)]out string path);[PreserveSig]int SetIconPath([MarshalAs(UnmanagedType.LPWStr)]string path,ref Guid context);
    [PreserveSig]int GetGroupingParam(out Guid grouping);[PreserveSig]int SetGroupingParam(ref Guid grouping,ref Guid context);
    [PreserveSig]int RegisterAudioSessionNotification(IntPtr client);[PreserveSig]int UnregisterAudioSessionNotification(IntPtr client);
    [PreserveSig]int GetSessionIdentifier([MarshalAs(UnmanagedType.LPWStr)]out string id);[PreserveSig]int GetSessionInstanceIdentifier([MarshalAs(UnmanagedType.LPWStr)]out string id);
    [PreserveSig]int GetProcessId(out uint processId);[PreserveSig]int IsSystemSoundsSession();[PreserveSig]int SetDuckingPreference(bool optOut);
}
[ComImport,Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface ISimpleAudioVolume {
    [PreserveSig]int SetMasterVolume(float level,ref Guid context);[PreserveSig]int GetMasterVolume(out float level);
    [PreserveSig]int SetMute([MarshalAs(UnmanagedType.Bool)]bool mute,ref Guid context);[PreserveSig]int GetMute([MarshalAs(UnmanagedType.Bool)]out bool mute);
}
