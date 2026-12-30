using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Web.Script.Serialization;
using Microsoft.Win32;

internal static class ChromeRegistration
{
    internal const string HostName = "com.crumbs.capture";
    private const string HostFile = "Crumbs.ChromeCapture.exe";
    private const string KeyPath = @"Software\Google\Chrome\NativeMessagingHosts\" + HostName;
    private static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 8192, RecursionLimit = 8 };

    internal static int Run(bool install, string origin)
    {
        string host = Process.GetCurrentProcess().MainModule.FileName;
        string localData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        if (!LocalAbsolutePath(localData) || !IsHostPath(host) || !PlainPath(host)) return 3;
        string manifest = Path.Combine(localData, "Crumbs", "chrome-host.json");

        using (var user32 = RegistryKey.OpenBaseKey(RegistryHive.CurrentUser, RegistryView.Registry32))
        using (var user64 = RegistryKey.OpenBaseKey(RegistryHive.CurrentUser, RegistryView.Registry64))
        using (var machine32 = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, RegistryView.Registry32))
        using (var machine64 = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, RegistryView.Registry64))
            return Configure(install, origin, host, manifest, KeyPath, user32, user64, machine32, machine64);
    }

    internal static int Configure(bool install, string origin, string host, string manifest, string keyPath,
        RegistryKey user32, RegistryKey user64, RegistryKey machine32, RegistryKey machine64)
    {
        // Chrome can discover registrations in either view. Preserve other installations.
        if (Claim(machine32, keyPath, manifest) != 0 || Claim(machine64, keyPath, manifest) != 0)
            return 2;
        int claim32 = Claim(user32, keyPath, manifest);
        int claim64 = Claim(user64, keyPath, manifest);
        if (claim32 == 2 || claim64 == 2) return 2;

        if (!PlainPath(manifest)) return 3;
        string recordedHost = null, original = null;
        bool exists = File.Exists(manifest);
        if (exists && !ReadManifest(manifest, origin, out recordedHost, out original)) return 3;
        bool registered = claim32 == 1 || claim64 == 1;
        string config = ManifestContents(host, origin);
        bool current = exists && SamePath(recordedHost, host) && original == config;
        if (!install) return registered && current ? 0 : 1;

        if (!current) WriteManifest(manifest, config, exists);
        if (registered) return 0;
        using (var key = user32.CreateSubKey(keyPath))
        {
            int claim = ReadClaim(key, manifest);
            if (claim == 2) return 2;
            if (claim == 0) key.SetValue("", manifest, RegistryValueKind.String);
        }
        return 0;
    }

    private static int Claim(RegistryKey root, string keyPath, string manifest)
    {
        using (var key = root.OpenSubKey(keyPath)) return key == null ? 0 : ReadClaim(key, manifest);
    }

    private static int ReadClaim(RegistryKey key, string manifest)
    {
        if (key.ValueCount == 0 && key.SubKeyCount == 0) return 0;
        var value = key.GetValue("", null, RegistryValueOptions.DoNotExpandEnvironmentNames) as string;
        return SamePath(value, manifest) && key.GetValueKind("") == RegistryValueKind.String ? 1 : 2;
    }

    private static bool SamePath(string left, string right)
    {
        return string.Equals(left, right, StringComparison.OrdinalIgnoreCase);
    }

    private static bool IsHostPath(string host)
    {
        return LocalAbsolutePath(host)
            && SamePath(Path.GetFileName(host), HostFile)
            && SamePath(Path.GetFileName(Path.GetDirectoryName(host)), "resources");
    }

    private static bool LocalAbsolutePath(string path)
    {
        return path != null && path.Length > 3 && char.IsLetter(path[0]) && path.Substring(1, 2) == @":\"
            && SamePath(Path.GetFullPath(path), path);
    }

    private static bool PlainPath(string target)
    {
        // Reject junctions, symbolic links and other redirected paths before reading or writing.
        for (var path = target; path != null; path = Path.GetDirectoryName(path))
        {
            try
            {
                if ((File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0) return false;
            }
            catch (FileNotFoundException) { }
            catch (DirectoryNotFoundException) { }
        }
        return !Directory.Exists(target);
    }

    private static bool ReadManifest(string manifest, string origin, out string host, out string contents)
    {
        host = null;
        contents = null;
        try
        {
            using (var stream = new FileStream(manifest, FileMode.Open, FileAccess.Read, FileShare.Read))
            using (var reader = new StreamReader(stream, new UTF8Encoding(false, true)))
            {
                if (stream.Length > 8192) return false;
                contents = reader.ReadToEnd();
                var data = Json.Deserialize<Dictionary<string, object>>(contents);
                object name, type, origins, executable, description;
                if (data == null || data.Count != 5
                    || !data.TryGetValue("name", out name) || !HostName.Equals(name)
                    || !data.TryGetValue("type", out type) || !"stdio".Equals(type)
                    || !data.TryGetValue("description", out description) || !"Crumbs local Chrome capture".Equals(description)
                    || !data.TryGetValue("allowed_origins", out origins)
                    || !data.TryGetValue("path", out executable)) return false;
                var allowed = origins as System.Collections.IList;
                host = executable as string;
                return allowed != null && allowed.Count == 1 && origin.Equals(allowed[0]) && IsHostPath(host);
            }
        }
        catch (ArgumentException) { return false; }
        catch (InvalidOperationException) { return false; }
    }

    private static string ManifestContents(string host, string origin)
    {
        return Json.Serialize(new {
            name = HostName, description = "Crumbs local Chrome capture", path = host,
            type = "stdio", allowed_origins = new[] { origin }
        });
    }

    private static void WriteManifest(string manifest, string config, bool exists)
    {
        string folder = Path.GetDirectoryName(manifest);
        Directory.CreateDirectory(folder);
        string temp = Path.Combine(folder, Guid.NewGuid().ToString("N") + ".tmp");
        try
        {
            using (var stream = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            using (var writer = new StreamWriter(stream, new UTF8Encoding(false)))
                writer.Write(config);
            if (exists) File.Replace(temp, manifest, null);
            else File.Move(temp, manifest);
        }
        finally
        {
            File.Delete(temp);
        }
    }
}
