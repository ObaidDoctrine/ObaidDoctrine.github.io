package com.obaiddoctrine.app

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * UI-only staging screen. It deliberately makes no network or AI inference calls.
 * The assistant is enabled only after a secured, authenticated API is available.
 */
@Composable
internal fun PsychologyAssistantScreen(padding: PaddingValues, isUrdu: Boolean) {
    Column(
        Modifier.fillMaxSize().padding(padding).padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text(
            if (isUrdu) "AI نفسیاتی مددگار" else "AI Psychology Assistant",
            color = DoctrineCream,
            fontSize = 27.sp,
            fontWeight = FontWeight.ExtraBold
        )
        Text(
            if (isUrdu) "نفسیات، انسانی رویّوں اور تعلقات کے بارے میں آسان اور تحقیق پر مبنی رہنمائی۔"
            else "Clear, evidence-informed guidance on psychology, human behaviour and relationships.",
            color = MutedText,
            fontSize = 14.sp,
            lineHeight = 22.sp
        )
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(20.dp),
            colors = CardDefaults.cardColors(containerColor = Color(0xFFE2F5F2))
        ) {
            Column(Modifier.padding(18.dp)) {
                Text(
                    if (isUrdu) "محفوظ تیاری جاری ہے" else "SECURE STAGING",
                    color = DoctrineOrange,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = 1.2.sp
                )
                Spacer(Modifier.height(8.dp))
                Text(
                    if (isUrdu) "چیٹ ابھی فعال نہیں۔ پہلے محفوظ لاگ اِن سیشن، API کی تصدیق اور غلط استعمال سے بچاؤ کے ٹیسٹ مکمل کیے جائیں گے۔ اس مرحلے پر کوئی پیغام سرور کو نہیں بھیجا جاتا۔"
                    else "Chat is not enabled yet. Secure app authentication, API verification and abuse-protection tests must pass first. No message is sent to a server in this preview.",
                    color = DoctrineCream,
                    fontSize = 14.sp,
                    lineHeight = 22.sp
                )
            }
        }
        Text(
            if (isUrdu) "یہ تعلیمی معلومات فراہم کرے گا، طبی تشخیص یا علاج نہیں۔"
            else "The assistant will provide educational information, not clinical diagnosis or treatment.",
            color = MutedText,
            fontSize = 12.sp,
            lineHeight = 19.sp
        )
    }
}
