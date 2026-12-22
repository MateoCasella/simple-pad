using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows.Forms;

[assembly: AssemblyTitle("Simple Pad")]
[assembly: AssemblyProduct("Simple Pad")]
[assembly: AssemblyVersion(SimplePadSetup.BuildInfo.FileVersion)]
[assembly: AssemblyFileVersion(SimplePadSetup.BuildInfo.FileVersion)]
[assembly: AssemblyInformationalVersion(SimplePadSetup.BuildInfo.Version)]

namespace SimplePadSetup {
    internal static class Program {
        [STAThread]
        static int Main(string[] args) {
            bool silent = args.Any(a => a.Equals("/S", StringComparison.OrdinalIgnoreCase));
#if UNINSTALLER
            const bool remove = true;
            bool isWorker = false;
#else
            const bool remove = false;
#endif
            try {
                if (!Environment.Is64BitOperatingSystem) throw new IOException("Esta edición de Simple Pad requiere Windows de 64 bits.");
                var installation = Installation.ForCurrentUser();
#if UNINSTALLER
                bool isWorkerArg = args.Any(a => a.Equals("/worker", StringComparison.OrdinalIgnoreCase));
                if (!isWorkerArg) {
                    try { Environment.CurrentDirectory = Path.GetTempPath(); } catch {}
                    string temp = Path.Combine(Path.GetTempPath(), "SimplePad-Uninstall-" + Guid.NewGuid().ToString("N") + ".exe");
                    File.Copy(Application.ExecutablePath, temp);
                    int parentPid = silent ? 0 : Process.GetCurrentProcess().Id;
                    var psi = new ProcessStartInfo(temp, "/worker " + parentPid + (silent ? " /S" : "")) {
                        UseShellExecute = false,
                        WorkingDirectory = Path.GetTempPath()
                    };
                    using (var worker = Process.Start(psi)) {
                        if (worker == null) return 1;
                        if (silent) {
                            worker.WaitForExit();
                            return worker.ExitCode;
                        }
                    }
                    return 0;
                }
                isWorker = true;
                int parent;
                if (args.Length > 1 && Int32.TryParse(args[1], out parent) && parent > 0) {
                    try { using (var p = Process.GetProcessById(parent)) p.WaitForExit(10000); }
                    catch (ArgumentException) {}
                }
#endif
                if (silent) {
                    installation.Run(remove, (percent, message) => {});
                    return 0;
                }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                using (var window = new SetupWindow(installation, remove)) {
                    Application.Run(window);
                    return window.ExitCode;
                }
            } catch (Exception error) {
                if (!silent) MessageBox.Show(error.Message, "Simple Pad", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return 1;
            }
#if UNINSTALLER
            finally {
                if (isWorker) ScheduleSelfDelete();
            }
#endif
        }

#if UNINSTALLER
        static void ScheduleSelfDelete() {
            try {
                string exePath = Path.GetFullPath(Application.ExecutablePath);
                string tempDir = Path.GetFullPath(Path.GetTempPath()).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar) + Path.DirectorySeparatorChar;
                string fileName = Path.GetFileName(exePath);
                if (exePath.StartsWith(tempDir, StringComparison.OrdinalIgnoreCase) &&
                    fileName.StartsWith("SimplePad-Uninstall-", StringComparison.OrdinalIgnoreCase) &&
                    exePath.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) {
                    ProcessStartInfo psi = new ProcessStartInfo();
                    psi.FileName = "cmd.exe";
                    psi.Arguments = "/d /c ping -n 3 127.0.0.1 >nul & del /f /q \"" + exePath + "\"";
                    psi.UseShellExecute = false;
                    psi.CreateNoWindow = true;
                    Process.Start(psi);
                }
            } catch {}
        }
#endif
    }

    internal sealed class SetupWindow : Form {
        readonly Installation install;
        readonly bool remove;
        readonly Label status;
        readonly ProgressBar progress;
        readonly Button action, cancel;
        bool busy, completed;
        public int ExitCode { get; private set; }
        internal SetupWindow(Installation installation, bool uninstall) {
            install = installation; remove = uninstall;
            Text = uninstall ? "Desinstalar Simple Pad" : "Instalar Simple Pad";
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            StartPosition = FormStartPosition.CenterScreen;
            FormBorderStyle = FormBorderStyle.FixedDialog; MaximizeBox = false;
            AutoScaleMode = AutoScaleMode.Dpi; ClientSize = new Size(494, 218);
            var name = new Label { Left=20, Top=18, Width=452, Height=34, Text="Simple Pad " + BuildInfo.Version,
                Font=new Font(SystemFonts.MessageBoxFont.FontFamily, 17, FontStyle.Bold) };
            var location = new Label { Left=20, Top=62, Width=452, Height=37, AutoEllipsis=true, Text=install.Target };
            status = new Label { Left=20, Top=108, Width=450, Height=34,
                Text=remove ? "Tus notas y archivos personales se conservarán." : "Instalación para tu usuario. Conserva las notas de versiones anteriores." };
            progress = new ProgressBar { Left=20, Top=146, Width=452, Height=9 };
            action = new Button { Left=262, Top=174, Width=105, Height=29, Text=remove ? "Desinstalar" :
                (File.Exists(Path.Combine(install.Target, Installation.Executable)) ? "Actualizar" : "Instalar") };
            cancel = new Button { Left=376, Top=174, Width=96, Height=29, Text="Cancelar" };
            Controls.AddRange(new Control[]{name, location, status, progress, action, cancel});
            AcceptButton = action; CancelButton = cancel;
            cancel.Click += (s,e) => Close();
            action.Click += (s,e) => ExecuteAction();
            FormClosing += (s,e) => { if (busy) e.Cancel = true; };
            ExitCode = 2;
        }
        async void ExecuteAction() {
            if (busy) return;
            if (completed) {
                if (!remove) {
                    try {
                        Process.Start(Path.Combine(install.Target, Installation.Executable));
                    } catch (Exception error) {
                        MessageBox.Show(this, error.Message, "Simple Pad", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    }
                }
                Close(); return;
            }
            busy = true; action.Enabled = false; cancel.Enabled = false;
            try {
                await Task.Run(() => install.Run(remove, (percent,message) =>
                    Invoke((Action)(() => { progress.Value = percent; status.Text = message; }))));
                completed = true; ExitCode = 0;
                action.Text = remove ? "Finalizar" : "Abrir Simple Pad"; cancel.Text = "Cerrar";
            } catch (Exception error) {
                ExitCode = 1; status.Text = error.Message;
                MessageBox.Show(this, error.Message, "Simple Pad", MessageBoxButtons.OK, MessageBoxIcon.Error);
            } finally {
                busy = false; action.Enabled = true; cancel.Enabled = true;
            }
        }
    }
}
