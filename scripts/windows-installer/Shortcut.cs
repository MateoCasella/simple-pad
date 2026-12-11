using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;

namespace SimplePadSetup {
    // IShellLinkW also implements IPersistFile and IPropertyStore.
    internal static class Shortcut {
        [ComImport, Guid("00021401-0000-0000-C000-000000000046")]
        private class ShellLink {}

        [ComImport, Guid("000214F9-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        private interface ILink {
            void GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder value, int size, IntPtr data, int flags);
            void GetIDList(out IntPtr list);
            void SetIDList(IntPtr list);
            void GetDescription([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder value, int size);
            void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string value);
            void GetWorkingDirectory([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder value, int size);
            void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string value);
            void GetArguments([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder value, int size);
            void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string value);
            void GetHotkey(out short hotkey);
            void SetHotkey(short hotkey);
            void GetShowCmd(out int show);
            void SetShowCmd(int show);
            void GetIconLocation([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder value, int size, out int index);
            void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string path, int index);
            void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string path, int reserved);
            void Resolve(IntPtr window, int flags);
            void SetPath([MarshalAs(UnmanagedType.LPWStr)] string path);
        }
        [StructLayout(LayoutKind.Sequential)] private struct PropertyKey { public Guid format; public uint id; }
        [StructLayout(LayoutKind.Explicit, Size=24)] private struct StringVariant {
            [FieldOffset(0)] public ushort type;
            [FieldOffset(8)] public IntPtr value;
        }
        [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        private interface IStore {
            void GetCount(out uint count);
            void GetAt(uint index, out PropertyKey key);
            void GetValue(ref PropertyKey key, out StringVariant value);
            void SetValue(ref PropertyKey key, ref StringVariant value);
            void Commit();
        }
        internal static string TargetOf(string file) {
            if (!File.Exists(file)) return null;
            var shell = new ShellLink();
            try {
                ((IPersistFile)shell).Load(file, 0);
                var value = new StringBuilder(32768);
                ((ILink)shell).GetPath(value, value.Capacity, IntPtr.Zero, 4);
                return value.ToString();
            } catch (COMException) {
                return null;
            } catch (IOException) {
                return null;
            } finally { Marshal.FinalReleaseComObject(shell); }
        }
        internal static bool PointsTo(string file, string expected) {
            string target = TargetOf(file);
            return target != null && String.Equals(target, expected, StringComparison.OrdinalIgnoreCase);
        }
        internal static void Write(string file, string target) {
            var shell = new ShellLink();
            var value = new StringVariant { type=31, value=Marshal.StringToCoTaskMemUni(BuildInfo.AppId) };
            try {
                var link = (ILink)shell;
                link.SetPath(target);
                link.SetWorkingDirectory(Path.GetDirectoryName(target));
                link.SetDescription("Simple Pad");
                link.SetIconLocation(target, 0);
                var key = new PropertyKey { format=new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"), id=5 };
                var store = (IStore)shell;
                store.SetValue(ref key, ref value);
                store.Commit();
                ((IPersistFile)shell).Save(file, true);
            } finally {
                Marshal.FreeCoTaskMem(value.value);
                Marshal.FinalReleaseComObject(shell);
            }
        }
    }
}
