"""Build the portfolio-safe technical CV. Run with: python cv/build_public_cv.py."""
from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, Table, TableStyle, KeepTogether
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from xml.sax.saxutils import escape

OUT = Path(__file__).with_name("Wes_Scarpa_CV.pdf")
# Use widely available fonts with a portable PDF built-in fallback.
font_dir = Path("/usr/share/fonts/truetype/liberation")
if (font_dir / "LiberationSans-Regular.ttf").exists():
    pdfmetrics.registerFont(TTFont("CVSans", str(font_dir / "LiberationSans-Regular.ttf")))
    pdfmetrics.registerFont(TTFont("CVSansBold", str(font_dir / "LiberationSans-Bold.ttf")))
    regular, bold = "CVSans", "CVSansBold"
else:
    regular, bold = "Helvetica", "Helvetica-Bold"
INK, MUTED, ACCENT, LINE = map(colors.HexColor, ["#172128","#48575F","#795522","#D3D8D9"])
S = {
    "name": ParagraphStyle("name", fontName=bold,fontSize=24,leading=26,textColor=INK,spaceAfter=4),
    "role": ParagraphStyle("role",fontName=regular,fontSize=11.5,leading=14,textColor=MUTED,spaceAfter=5),
    "contact": ParagraphStyle("contact",fontName=regular,fontSize=9.4,leading=12,textColor=ACCENT,spaceAfter=5),
    "heading": ParagraphStyle("section",fontName=bold,fontSize=11.2,leading=14,textColor=ACCENT,spaceAfter=4,spaceBefore=6),
    "entry": ParagraphStyle("entry",fontName=bold,fontSize=10.6,leading=13,textColor=INK),
    "date": ParagraphStyle("date",fontName=regular,fontSize=9.2,leading=12,textColor=MUTED,alignment=2),
    "sub": ParagraphStyle("sub",fontName=regular,fontSize=9.5,leading=11.5,textColor=MUTED,spaceAfter=3),
    "body": ParagraphStyle("body",fontName=regular,fontSize=10.0,leading=12.1,textColor=INK,spaceAfter=1.6),
    "bullet": ParagraphStyle("bullet",fontName=regular,fontSize=10,leading=12.1,textColor=INK,spaceAfter=1.6,leftIndent=10,firstLineIndent=-10),
}
def P(text, key): return Paragraph(text,S[key])
story=[]
def heading(text):
    story.append(P(escape(text.upper()),"heading"))
    rule=Table([[""]],colWidths=[498],rowHeights=[.65])
    rule.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,-1),LINE),("TOPPADDING",(0,0),(-1,-1),0),("BOTTOMPADDING",(0,0),(-1,-1),0)]))
    story.extend([rule,Spacer(1,4)])
def entry(title,date,subtitle,bullets=(),detail=None):
    tab=Table([[P(escape(title),"entry"),P(escape(date),"date")]],colWidths=[358,140],hAlign="LEFT")
    tab.setStyle(TableStyle([("VALIGN",(0,0),(-1,-1),"TOP"),("LEFTPADDING",(0,0),(-1,-1),0),("RIGHTPADDING",(0,0),(-1,-1),0),("TOPPADDING",(0,0),(-1,-1),0),("BOTTOMPADDING",(0,0),(-1,-1),0)]))
    items=[tab]
    if subtitle: items.append(P(escape(subtitle),"sub"))
    if detail: items.append(P(escape(detail),"body"))
    for b in bullets: items.append(P("• "+escape(b),"bullet"))
    items.append(Spacer(1,4))
    story.append(KeepTogether(items))

def intro():
    story.extend([P("Wes Scarpa","name"),P("Electrical Engineering &amp; Physics | Technical CV","role"),
        P('<link href="mailto:scarpa@oxy.edu" color="#795522">scarpa@oxy.edu</link> &nbsp; · &nbsp; <link href="https://wesscarpa.github.io/" color="#795522">wesscarpa.github.io</link> &nbsp; · &nbsp; <link href="https://github.com/wesscarpa" color="#795522">github.com/wesscarpa</link> &nbsp; · &nbsp; <link href="https://www.linkedin.com/in/wes-scarpa" color="#795522">LinkedIn</link>',"contact")])

intro()
heading("Education")
entry("Columbia University", "Expected Dec 2028","B.S. Electrical Engineering | New York, NY",detail="Coursework: Solid-state devices, circuit analysis, signals and systems, AIoT.")
entry("Occidental College", "Expected Dec 2028","B.A. Physics (Occidental–Columbia Combined Plan) | Los Angeles, CA",detail="Physics coursework completed; both degrees expected December 2028. GPA: 3.8/4.0.")
entry("California Institute of Technology","Jan–Dec 2024","Exchange coursework | Pasadena, CA",detail="Circuits and systems, electronic system prototyping and mechanical prototyping.")
heading("Research experience")
entry("Muon Tomography Instrumentation","Spring 2026","Occidental College | KoBold Metals-funded research",[
    "Investigated differential arrival timing of dual-ended scintillator signals to improve cosmic-ray muon hit localization for mineral exploration.",
    "Developed register-level TDC-GP22 timing firmware for an ESP32 over SPI; compared preliminary measurements with oscilloscope readings.",
    "Designed and fabricated a two-layer KiCad PCB for high-speed experiments; documented signal-integrity design and unresolved validation work."
])
entry("Battery Dispatch Optimization","Aug–Dec 2025","Occidental College | Undergraduate researcher",[
    "Developed an R-based constrained search for daily dispatch thresholds of a 2 MWh / 1 MW campus battery using historical 15-minute demand data.",
    "Built predictive models and evaluated held-out 2024 demand; reported $13,049 in simulated annual savings (not realized revenue)."
])
heading("Engineering experience")
entry("Columbia Formula Racing","Aug 2026–Present","Low Voltage Systems Engineer",[
    "Developed embedded C firmware for STM32G4 telemetry board bring-up, with CAN, I²C, SPI and DMA-based ADC acquisition.",
    "Designed a 0.52 in² mixed-signal strain-gauge PCB in Altium for suspension instrumentation, with bridge sensing, 24-bit conversion, SPI and transient protection. Hardware validation is ongoing."
])
heading("Professional experience")
entry("Los Angeles Cleantech Incubator","Summer 2025","Unlocking Innovation Intern",[
    "Evaluated outcomes across 90+ cleantech pilot projects; consolidated records, analyzed startup data, and developed program evaluation case studies and impact visualizations."
])
story.append(PageBreak())
story.extend([P("Wes Scarpa","name"),P("Technical projects, leadership &amp; skills","role")])
heading("Selected technical projects")
entry("BlockScope | Edge AI Environmental Monitoring","Nov–Dec 2026","Columbia University | Three-person project",[
    "Led hardware development and contributed embedded software for a Raspberry Pi 5 system with gas sensors, 16-bit ADC, microphone, camera and OLED.",
    "Developed multithreaded sensor acquisition and configurable event handling, SVM-based scent classification and pretrained YAMNet acoustic inference; contributed to dashboard and incident reporting.",
    "Small-dataset randomized splits reached approximately 97% cigarette classification accuracy; air-versus-garbage classification remained approximately 60%. These are prototype results."
])
entry("Star Compass | Embedded Celestial Navigation","May 2025","Occidental College | Robotics",[
    "Developed a handheld Arduino navigation prototype integrating GPS, RTC, IMU and LCD over UART and I²C.",
    "Implemented register-level IMU acquisition, magnetometer calibration, digital filtering and celestial target lookup; resolved an I²C address conflict."
])
entry("WindTunnelPy | Computational Fluid Dynamics","Dec 2024","Occidental College | Individual computational physics project",[
    "Developed an interactive Python/NumPy simulator for two-dimensional incompressible flow around a circular obstacle, adapting a finite-difference Navier–Stokes solver.",
    "Investigated stability, time-step sensitivity, grid refinement, pressure fields and wake patterns; documented numerical methods and limitations."
])
heading("Campus experience & leadership")
entry("Occidental College","Aug 2025–May 2026","Physics AMP Tutor",[
    "Led weekly physics problem-solving workshops with up to 40 students per session; developed worksheets, practice exams and review materials in coordination with faculty."
])
entry("Occidental College","Started Aug 2025","ITS Technician",detail="Campus technology troubleshooting and classroom support.")
entry("Eagle Scout","Sep 2022","Soil Born Farms | American kestrel habitat project",detail="Led 30+ volunteers and coordinated 130+ volunteer hours for habitat improvement.")
heading("Technical skills")
for group,items in [
    ("Languages","C, C++, Python, MicroPython, R, Java, JavaScript, MATLAB"),
    ("Embedded & hardware","STM32, ESP32, Raspberry Pi, Arduino, STM32 HAL, DMA, CAN, SPI, I²C, UART, Altium, KiCad, LTspice"),
    ("Scientific computing & ML","NumPy, Pandas, scikit-learn, PyTorch, TensorFlow, numerical optimization, regression, finite differences, digital signal processing"),
    ("Software & laboratory","Linux, Git, Flask, Node.js, Google Cloud, Firestore, Excel, Salesforce, oscilloscopes, signal generators, PCB assembly, soldering, 3D printing")
]:
    story.append(P(f'<font name="{bold}">{escape(group)}:</font> {escape(items)}',"body"))

def footer(canvas,doc):
    w,h=letter
    canvas.saveState()
    canvas.setStrokeColor(LINE);canvas.setLineWidth(.6);canvas.line(57,31,w-57,31)
    canvas.setFillColor(MUTED);canvas.setFont(regular,8.2)
    canvas.drawString(57,19,"Wes Scarpa | Public technical CV | December 2026")
    canvas.drawRightString(w-57,19,str(doc.page))
    canvas.restoreState()
doc=SimpleDocTemplate(str(OUT),pagesize=letter,rightMargin=51,leftMargin=51,topMargin=35,bottomMargin=42,title="Wes Scarpa | Technical CV",author="Wes Scarpa")
doc.build(story,onFirstPage=footer,onLaterPages=footer)
print(OUT)
