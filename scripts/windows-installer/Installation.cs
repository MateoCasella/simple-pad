using Microsoft.Win32;
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Xml.Linq;

namespace SimplePadSetup {
    public sealed class Installation {
        // These are the per-user keys used by electron-builder for com.simplepad.app.
        public const string AppKey = @"Software\a05f46c3-e51a-5f33-b2b8-1aa6bffc8879";
        public const string EntryKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\a05f46c3-e51a-5f33-b2b8-1aa6bffc8879";
        public const string Executable = "Simple Pad.exe";
        public const string Uninstaller = "Uninstall Simple Pad.exe";
        readonly RegistryKey user;
        readonly string menuLink, desktopLink, work;
        public string Target { get; private set; }

        public Installation(RegistryKey userRegistry, string defaultTarget, string programsMenu, string desktop) {
            user = userRegistry;
            string registered = null;
            using (var key = user.OpenSubKey(AppKey)) if (key != null) registered = key.GetValue("InstallLocation") as string;
            Target = Path.GetFullPath(String.IsNullOrWhiteSpace(registered) ? defaultTarget : registered).TrimEnd(Path.DirectorySeparatorChar);
            if (String.IsNullOrEmpty(Path.GetDirectoryName(Target))) throw new IOException("La carpeta registrada no es válida.");
            menuLink = Path.Combine(programsMenu, "Simple Pad.lnk");
            desktopLink = Path.Combine(desktop, "Simple Pad.lnk");
            work = Target + ".simplepad-update";
        }

        public static Installation ForCurrentUser() {
            return new Installation(Registry.CurrentUser,
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "Simple Pad"),
                Environment.GetFolderPath(Environment.SpecialFolder.Programs),
                Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory));
        }

        static string Child(string root, string name) {
            if (String.IsNullOrWhiteSpace(name) || name.IndexOf(':') >= 0 || Path.IsPathRooted(name))
                throw new InvalidDataException("Ruta de paquete no válida.");
            string full = Path.GetFullPath(Path.Combine(root, name));
            if (!full.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("Ruta fuera de la aplicación.");
            return full;
        }
        static void EnsureNoLink(string path) {
            if ((Directory.Exists(path) || File.Exists(path)) && (File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0)
                throw new IOException("No se puede actualizar un enlace: " + path);
        }
        void CheckManagedPath(string name) {
            string current = Child(Target, name);
            while (!String.Equals(current, Target, StringComparison.OrdinalIgnoreCase)) {
                EnsureNoLink(current);
                current = Path.GetDirectoryName(current);
            }
        }
        static void MoveFile(string from, string to) {
            Directory.CreateDirectory(Path.GetDirectoryName(to));
            File.Move(from, to);
        }
        static string[] ManagedFiles() {
            using (var stream = typeof(Installation).Assembly.GetManifestResourceStream("simplepad.files"))
            using (var reader = new StreamReader(stream))
                return reader.ReadToEnd().Split(new[]{'\r','\n'}, StringSplitOptions.RemoveEmptyEntries);
        }
        bool IsRecognizedProgram() {
            string path = Path.Combine(Target, Executable);
            return File.Exists(path) && FileVersionInfo.GetVersionInfo(path).ProductName == "Simple Pad";
        }
        static bool IsSimplePadExecutable(string path) {
            if (String.IsNullOrWhiteSpace(path)) return false;
            try {
                if (!File.Exists(path)) return false;
                if (!String.Equals(Path.GetFileName(path), Executable, StringComparison.OrdinalIgnoreCase)) return false;
                return FileVersionInfo.GetVersionInfo(path).ProductName == "Simple Pad";
            } catch (IOException) {
                return false;
            } catch (UnauthorizedAccessException) {
                return false;
            }
        }
        bool OwnsStartMenuLink() {
            return Shortcut.PointsTo(menuLink, Path.Combine(Target, Executable)) ||
                IsSimplePadExecutable(Shortcut.TargetOf(menuLink));
        }
        void CheckClosed() {
            string targetApp = Path.Combine(Target, Executable);
            foreach (var process in Process.GetProcessesByName("Simple Pad")) {
                using (process) {
                    string file = null;
                    try { file = process.MainModule.FileName; }
                    catch (System.ComponentModel.Win32Exception) {}
                    catch (InvalidOperationException) {}
                    if (String.Equals(file, targetApp, StringComparison.OrdinalIgnoreCase))
                        throw new IOException("Cerrá Simple Pad y volvé a ejecutar esta operación. Tus notas se guardan al cerrar la ventana.");
                }
            }
        }

        void Extract(string dest, Action<int,string> report) {
            using (var stream = typeof(Installation).Assembly.GetManifestResourceStream("simplepad.zip")) {
                if (stream == null) throw new InvalidDataException("Este archivo no incluye el instalador.");
                using (var hash = SHA256.Create()) {
                    string actual = BitConverter.ToString(hash.ComputeHash(stream)).Replace("-", "");
                    if (!String.Equals(actual, BuildInfo.PayloadHash, StringComparison.OrdinalIgnoreCase))
                        throw new InvalidDataException("La descarga no está completa. Volvé a descargar el instalador.");
                }
                stream.Position = 0;
                using (var zip = new ZipArchive(stream, ZipArchiveMode.Read)) {
                    var names = new HashSet<string>(ManagedFiles(), StringComparer.OrdinalIgnoreCase);
                    long total = zip.Entries.Sum(e => e.Length), extracted = 0;
                    foreach (var entry in zip.Entries) {
                        string name = entry.FullName.Replace('/', Path.DirectorySeparatorChar);
                        if (!names.Remove(name)) throw new InvalidDataException("Contenido inesperado en el paquete.");
                        string file = Child(dest, name);
                        Directory.CreateDirectory(Path.GetDirectoryName(file));
                        using (var source = entry.Open()) using (var output = File.Create(file)) source.CopyTo(output);
                        extracted += entry.Length;
                        report((int)(70 * extracted / total), "Preparando los archivos…");
                    }
                    if (names.Count != 0) throw new InvalidDataException("Faltan archivos de la aplicación.");
                }
            }
        }

        static readonly string[] AppValues = {"InstallLocation", "ShortcutName", "KeepShortcuts"};
        static readonly string[] EntryValues = {"DisplayName", "DisplayVersion", "DisplayIcon", "InstallLocation", "UninstallString",
            "QuietUninstallString", "NoModify", "NoRepair", "EstimatedSize"};
        XElement SaveKey(string path, IEnumerable<string> names) {
            using (var key = user.OpenSubKey(path)) {
                var record = new XElement("key", new XAttribute("path", path), new XAttribute("exists", key != null));
                foreach (var name in names) {
                    var item = new XElement("value", new XAttribute("name", name));
                    object value = key == null ? null : key.GetValue(name, null, RegistryValueOptions.DoNotExpandEnvironmentNames);
                    if (value != null) {
                        RegistryValueKind kind = key.GetValueKind(name);
                        if (kind != RegistryValueKind.String && kind != RegistryValueKind.ExpandString && kind != RegistryValueKind.DWord)
                            throw new IOException("La inscripción anterior de Simple Pad tiene un formato no compatible.");
                        item.SetAttributeValue("type", kind);
                        item.Value = Convert.ToString(value, System.Globalization.CultureInfo.InvariantCulture);
                    }
                    record.Add(item);
                }
                return record;
            }
        }
        void RestoreRegistration(XElement journal) {
            foreach (var section in journal.Elements("key")) {
                string path = (string)section.Attribute("path");
                if (path != AppKey && path != EntryKey) throw new InvalidDataException("Registro de recuperación no válido.");
                using (var key = user.CreateSubKey(path)) {
                    foreach (var item in section.Elements("value")) {
                        string name = (string)item.Attribute("name");
                        if (!(path == AppKey ? AppValues : EntryValues).Contains(name)) throw new InvalidDataException();
                        string kind = (string)item.Attribute("type");
                        if (kind == null) key.DeleteValue(name, false);
                        else {
                            var type = (RegistryValueKind)Enum.Parse(typeof(RegistryValueKind), kind);
                            key.SetValue(name, type == RegistryValueKind.DWord ? (object)Int32.Parse(item.Value) : item.Value, type);
                        }
                    }
                }
                if (!(bool)section.Attribute("exists")) DeleteEmptyKey(path);
            }
            RestoreLink(menuLink, "start.lnk", (bool)journal.Attribute("menu"));
            RestoreLink(desktopLink, "desktop.lnk", (bool)journal.Attribute("desktop"));
        }
        void RestoreLink(string dest, string backupName, bool existed) {
            if (existed) {
                Directory.CreateDirectory(Path.GetDirectoryName(dest));
                File.Copy(Path.Combine(work, backupName), dest, true);
            }
            else if (backupName == "start.lnk" && File.Exists(dest)) File.Delete(dest);
        }
        void DeleteEmptyKey(string path) {
            using (var key = user.OpenSubKey(path)) {
                if (key == null || key.ValueCount != 0 || key.SubKeyCount != 0) return;
            }
            user.DeleteSubKey(path, false);
        }
        void Register(long size) {
            string app = Path.Combine(Target, Executable), uninstall = "\"" + Path.Combine(Target, Uninstaller) + "\"";
            Directory.CreateDirectory(Path.GetDirectoryName(menuLink));
            Shortcut.Write(menuLink, app);
            using (var key = user.CreateSubKey(AppKey)) {
                key.SetValue("InstallLocation", Target); key.SetValue("ShortcutName", "Simple Pad"); key.SetValue("KeepShortcuts", "true");
            }
            using (var key = user.CreateSubKey(EntryKey)) {
                key.SetValue("DisplayName", "Simple Pad"); key.SetValue("DisplayVersion", BuildInfo.Version);
                key.SetValue("DisplayIcon", app + ",0"); key.SetValue("InstallLocation", Target);
                key.SetValue("UninstallString", uninstall); key.SetValue("QuietUninstallString", uninstall + " /S");
                key.SetValue("NoModify", 1); key.SetValue("NoRepair", 1); key.SetValue("EstimatedSize", (int)(size / 1024));
            }
        }
        void Unregister(XElement journal) {
            string app = Path.Combine(Target, Executable);
            if ((bool)journal.Attribute("menu") && Shortcut.PointsTo(menuLink, app)) File.Delete(menuLink);
            if ((bool)journal.Attribute("desktop") && Shortcut.PointsTo(desktopLink, app)) File.Delete(desktopLink);
            foreach (var pair in new[]{new { Path=AppKey, Names=AppValues }, new { Path=EntryKey, Names=EntryValues }}) {
                using (var key = user.OpenSubKey(pair.Path, true)) if (key != null)
                    foreach (string name in pair.Names) key.DeleteValue(name, false);
                DeleteEmptyKey(pair.Path);
            }
        }

        void Recover() {
            if (!Directory.Exists(work)) return;
            EnsureNoLink(work);
            string owner = Path.Combine(work, "owner");
            if (!Directory.EnumerateFileSystemEntries(work).Any()) { Directory.Delete(work); return; }
            if (!File.Exists(owner) || File.ReadAllText(owner) != BuildInfo.AppId)
                throw new IOException("La carpeta temporal de actualización ya existe y no pertenece a Simple Pad.");
            string journalFile = Path.Combine(work, "journal.xml");
            if (File.Exists(journalFile) && !File.Exists(Path.Combine(work,"committed"))) {
                XElement journal = XElement.Load(journalFile);
                foreach (var item in journal.Elements("file").Reverse()) {
                    string name = (string)item.Attribute("name");
                    CheckManagedPath(name);
                    string old = Child(Path.Combine(work,"previous"), name), live = Child(Target, name);
                    if (File.Exists(old)) {
                        File.Delete(live);
                        MoveFile(old, live);
                    } else if (!(bool)item.Attribute("exists") && !File.Exists(Child(Path.Combine(work,"incoming"), name))) {
                        File.Delete(live);
                    }
                }
                if (File.Exists(Path.Combine(work,"shell-started"))) RestoreRegistration(journal);
            }
            // Once detached, a power loss during cleanup cannot turn a successful commit
            // into a partial rollback the next time the installer runs.
            string detached = work + ".clean-" + Guid.NewGuid().ToString("N");
            Directory.Move(work, detached);
            TryCleanDetached(detached);
        }
        static void TryCleanDetached(string dir) {
            try {
                EnsureNoLink(dir);
                string marker = Path.Combine(dir,"owner");
                if (!Directory.EnumerateFileSystemEntries(dir).Any()) { Directory.Delete(dir); return; }
                if (!File.Exists(marker) || File.ReadAllText(marker) != BuildInfo.AppId) return;
                foreach (string file in Directory.EnumerateFiles(dir)) if (file != marker) File.Delete(file);
                foreach (string folder in Directory.EnumerateDirectories(dir)) Directory.Delete(folder,true);
                File.Delete(marker);
                Directory.Delete(dir);
            } catch (IOException) {} catch (UnauthorizedAccessException) {}
        }
        public void Run(bool remove, Action<int,string> report) {
            using (var mutex = new Mutex(false, @"Local\SimplePad-Setup-" + BuildInfo.AppId)) {
                bool acquired;
                try { acquired = mutex.WaitOne(0); } catch (AbandonedMutexException) { acquired = true; }
                if (!acquired) throw new IOException("Ya se está ejecutando otra instalación de Simple Pad.");
                try { Change(remove, report); } finally { mutex.ReleaseMutex(); }
            }
        }
        void Change(bool remove, Action<int,string> report) {
            CheckClosed();
            EnsureNoLink(Target);
            Recover();
            if (Directory.Exists(Target) && !IsRecognizedProgram() &&
                ManagedFiles().Any(name => File.Exists(Child(Target,name)) || Directory.Exists(Child(Target,name))))
                throw new IOException("La carpeta de destino contiene archivos que coinciden con los del programa y no se reconoce como una instalación de Simple Pad.");
            if (remove && !IsRecognizedProgram()) throw new IOException("No se encontró Simple Pad en la carpeta registrada.");
            if (!remove && File.Exists(menuLink) && !OwnsStartMenuLink())
                throw new IOException("El acceso «Simple Pad» del menú Inicio pertenece a otra aplicación.");
            string parent = Path.GetDirectoryName(work), prefix = Path.GetFileName(work) + ".clean-";
            Directory.CreateDirectory(parent);
            foreach (string dir in Directory.EnumerateDirectories(parent,prefix+"*")) {
                Guid id;
                if (Guid.TryParseExact(Path.GetFileName(dir).Substring(prefix.Length),"N",out id)) TryCleanDetached(dir);
            }
            string pending = work + ".clean-" + Guid.NewGuid().ToString("N");
            Directory.CreateDirectory(pending);
            File.WriteAllText(Path.Combine(pending,"owner"), BuildInfo.AppId);
            Directory.Move(pending,work);
            string incoming = Path.Combine(work,"incoming"), previous = Path.Combine(work,"previous");
            try {
                if (!remove) Extract(incoming, report);
                var names = ManagedFiles().OrderBy(n => n == Executable ? 0 : 1).ToArray();
                var journal = new XElement("transaction", new XAttribute("menu", File.Exists(menuLink)),
                    new XAttribute("desktop", File.Exists(desktopLink)), SaveKey(AppKey, AppValues), SaveKey(EntryKey, EntryValues));
                if (File.Exists(menuLink)) File.Copy(menuLink, Path.Combine(work,"start.lnk"));
                if (File.Exists(desktopLink)) File.Copy(desktopLink, Path.Combine(work,"desktop.lnk"));
                foreach (string name in names) {
                    CheckManagedPath(name);
                    journal.Add(new XElement("file", new XAttribute("name",name), new XAttribute("exists",File.Exists(Child(Target,name)))));
                }
                journal.Save(Path.Combine(work,"journal.tmp"));
                File.Move(Path.Combine(work,"journal.tmp"), Path.Combine(work,"journal.xml"));
                report(75, remove ? "Quitando Simple Pad…" : "Actualizando la aplicación…");
                // Remove the launch target first. Publish it last, when every asset is ready.
                foreach (string name in names) if (File.Exists(Child(Target,name))) MoveFile(Child(Target,name), Child(previous,name));
                if (!remove) foreach (string name in names.Reverse()) MoveFile(Child(incoming,name), Child(Target,name));
                File.WriteAllText(Path.Combine(work,"shell-started"), "");
                if (remove) Unregister(journal);
                else Register(names.Sum(n => new FileInfo(Child(Target,n)).Length));
                File.WriteAllText(Path.Combine(work,"committed"), "");
            } catch { Recover(); throw; }
            Recover();
            if (remove) {
                foreach (string dir in ManagedFiles().Select(name => Path.GetDirectoryName(Child(Target,name))).Distinct().OrderByDescending(s=>s.Length))
                    if (Directory.Exists(dir) && !Directory.EnumerateFileSystemEntries(dir).Any()) Directory.Delete(dir);
            }
            report(100, remove ? "Simple Pad se desinstaló." : "Simple Pad está listo.");
        }
    }
}
