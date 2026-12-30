using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Threading;
using System.IO.Pipes;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Text;

internal static class ChromeCapture
{
    private const string Origin = "chrome-extension://cpocohnlnikdlpjbfpafideekkmkpdmb/";
    private const int MaxRequest = 128 * 1024;
    private const int MaxResponse = 32768;
    private static readonly SecurityIdentifier User = WindowsIdentity.GetCurrent().User;
    private static readonly string PipeName = "Crumbs.ChromeCapture.v1." + User.Value;

    private static void ReadExactly(Stream stream, byte[] buffer, bool timed)
    {
        int offset = 0;
        while (offset < buffer.Length)
        {
            int count;
            if (timed)
            {
                var read = stream.ReadAsync(buffer, offset, buffer.Length - offset);
                if (!read.Wait(5000)) throw new TimeoutException();
                count = read.Result;
            }
            else count = stream.Read(buffer, offset, buffer.Length - offset);
            if (count == 0) throw new EndOfStreamException();
            offset += count;
        }
    }

    private static byte[] ReadFrame(Stream stream, int maximum, bool timed = false)
    {
        byte[] header = new byte[4];
        ReadExactly(stream, header, timed);
        int size = BitConverter.ToInt32(header, 0);
        if (size <= 0 || size > maximum) throw new InvalidDataException();
        byte[] payload = new byte[size];
        ReadExactly(stream, payload, timed);
        return payload;
    }

    private static void WriteFrame(Stream stream, byte[] payload, bool timed = false)
    {
        byte[] frame = new byte[4 + payload.Length];
        BitConverter.GetBytes(payload.Length).CopyTo(frame, 0);
        payload.CopyTo(frame, 4);
        if (timed)
        {
            var write = stream.WriteAsync(frame, 0, frame.Length);
            if (!write.Wait(5000)) throw new TimeoutException();
        }
        else stream.Write(frame, 0, frame.Length);
        stream.Flush();
    }

    private static byte[] Status(string value)
    {
        return Encoding.ASCII.GetBytes("{\"status\":\"" + value + "\"}");
    }

    private static void Reply(NamedPipeServerStream server, byte[] reply)
    {
        WriteFrame(server, reply, true);
        // Keep the pipe open until the client consumes the bytes. Disconnect discards unread data.
        ReadExactly(server, new byte[1], true);
    }

    private static void Serve(Stream fromApp, Stream toApp)
    {
        var access = new PipeSecurity();
        access.SetAccessRuleProtection(true, false);
        access.SetOwner(User);
        access.AddAccessRule(new PipeAccessRule(
            new SecurityIdentifier(WellKnownSidType.NetworkSid, null), PipeAccessRights.FullControl, AccessControlType.Deny));
        access.AddAccessRule(new PipeAccessRule(User, PipeAccessRights.FullControl, AccessControlType.Allow));
        using (var server = new NamedPipeServerStream(PipeName, PipeDirection.InOut, 1,
            PipeTransmissionMode.Byte, PipeOptions.Asynchronous, MaxResponse, MaxRequest, access))
        {
            while (true)
            {
                server.WaitForConnection();
                try
                {
                    byte[] request;
                    try { request = ReadFrame(server, MaxRequest, true); }
                    catch (InvalidDataException)
                    {
                        Reply(server, Status("rejected"));
                        continue;
                    }

                    // Only Electron validates and saves the request. Losing its stdio ends the broker.
                    WriteFrame(toApp, request);
                    var reply = ReadFrame(fromApp, MaxResponse);
                    Reply(server, reply);
                }
                catch (TimeoutException) { }
                catch (AggregateException) { }
                catch (IOException) { }
                finally { server.Disconnect(); }
            }
        }
    }

    private static byte[] Relay(byte[] request)
    {
        using (var client = new NamedPipeClientStream(".", PipeName,
            PipeAccessRights.ReadWrite | PipeAccessRights.ReadPermissions, PipeOptions.Asynchronous,
            TokenImpersonationLevel.Identification, HandleInheritability.None))
        {
            client.Connect(1500);
            if (!User.Equals(client.GetAccessControl().GetOwner(typeof(SecurityIdentifier))))
                return Status("unavailable");
            WriteFrame(client, request, true);
            var reply = ReadFrame(client, MaxResponse, true);
            try { client.WriteByte(1); }
            catch (IOException) { }
            return reply;
        }
    }

    public static int Main(string[] args)
    {
        try
        {
            if (args.Length == 1 && (args[0] == "--register-chrome" || args[0] == "--check-chrome"))
                return ChromeRegistration.Run(args[0] == "--register-chrome", Origin);
            using (var input = Console.OpenStandardInput())
            using (var output = Console.OpenStandardOutput())
            {
                if (args.Length == 2 && args[0] == "--serve")
                {
                    var parent = Process.GetProcessById(int.Parse(args[1], CultureInfo.InvariantCulture));
                    var watch = new Thread(() => { parent.WaitForExit(); Environment.Exit(0); });
                    watch.IsBackground = true;
                    watch.Start();
                    Serve(input, output);
                }
                else
                {
                    if (args.Length == 0 || args[0] != Origin) return 1;
                    byte[] response;
                    try
                    {
                        var request = ReadFrame(input, MaxRequest);
                        try { response = Relay(request); }
                        catch { response = Status("unavailable"); }
                    }
                    catch (InvalidDataException) { response = Status("rejected"); }
                    WriteFrame(output, response);
                }
            }
            return 0;
        }
        catch { return 1; }
    }
}
