# Meen Kheser demo script (about 80 seconds)

Voice: Egyptian Arabic, English technical words kept in English (his standing preference). Site language: English (default). Screens are in `submission/screens/` at 1280 px width, one per beat. Everything shown is a saved real run on open-source SIE; nothing is a mock.

| Beat | Time | Screen | Voiceover (Egyptian Arabic) | English gloss |
| --- | --- | --- | --- | --- |
| 0 | 0-8 s | `01-desk-overview.png` | أنا مصطفى. ده «مين خسر»: مكتب طلبات على واتساب لموزّع صغير في بونا. الطلبات بتيجي نص وPDF وصور، وبلغات مختلفة. | I'm Mostafa. Meen Kheser is a WhatsApp order desk for a small distributor in Pune. Orders arrive as text, PDF and images, in different languages. |
| 1 | 8-23 s | `02-arabic-text.png` | أول طلب بالعربي: «عايز ٥ كراتين ماجى اندومي ١٢ علبة». الاسم مكتوب غلط، بس SIE بيربطه بـ Maggi 70g بثقة 0.945، ويرد على المشتري بالعربي. الرد مستني موافقة المالك لأنه بيلزم فلوس. | First order in Arabic. The name is spelled messily, SIE still matches it to Maggi 70g with 0.945 confidence and replies in Arabic. The reply waits for the owner because it commits money. |
| 2 | 23-38 s | `03-english-pdf.png` | تاني طلب PDF بالإنجليزي. SIE بيقرا الجدول من الملف. الحساب هيعدّي حد الائتمان بـ 15,580 روبية، فالنظام بيوقّف الطلب ويشرح السبب. | Second order, an English PDF. SIE reads the table from the file. It would exceed the credit limit by Rs 15,580, so the order is held and the reason is shown. |
| 3 | 38-52 s | `04-hinglish-printed-image.png` | تالت طلب صورة ورقة مطبوعة بـ Hinglish. الـ OCR بتاع SIE بيقراها، والمشتري طالب السعر 1650 والتكلفة 1690، فالنظام بيوقّف الطلب: خسارة 120 روبية. | Third, an image of a printed sheet in Hinglish. SIE OCR reads it. The buyer asks Rs 1,650 for a case that costs Rs 1,690, so it is held: Rs 120 loss. |
| 4 | 52-65 s | `05-ask-not-guess.png` | رابع طلب: «5 peti aashirvaad atta». ممكن 5 كيلو أو 10 كيلو، والفرق بينهم 0.004 بس. النظام مش بيخمّن، بيسأل المشتري. | Fourth: "5 peti aashirvaad atta". Could be 5kg or 10kg, only 0.004 apart. The agent does not guess, it asks the buyer. |
| 5 | 65-75 s | `06-hindi-text.png` | وآخر طلب بالهندي بحروف देवनागरी، والرد بيرجع بالهندي برضه. | Last, an order in Hindi in Devanagari, and the reply is in Hindi too. |
| 6 | 75-85 s | `07-try-box-note.png` | كل رد بيعدّي على حارس قبل ما يتبعت. والحدود بصراحة: مفيش voice note ولا خط يد لسه، والنسخة العامة محتاجة سيرفر SIE. الكود على GitHub. | Every reply passes a guard before sending. Limits, plainly: no voice notes and no handwriting yet, and the public demo needs a hosted SIE server. Code is on GitHub. |

Notes for recording
- Walk the cards in this order. Open each card, let the "Read from the file by SIE" box and the confidence numbers show for about 2 seconds.
- Say "Rs" numbers exactly as on screen: 15,580 and 120 and 0.945 and 0.004.
- Do not say "photo of a handwritten list". The image is a printed sheet that I rendered, then rotated, blurred and noised.
- Do not use the "try your own order" box on camera: no SIE server is hosted, so it shows the not-connected message.
