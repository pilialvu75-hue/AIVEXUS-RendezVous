package com.aivexus.rendezvous

import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Looper
import androidx.core.content.FileProvider
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowToast
import java.util.zip.ZipInputStream

/** Native bridge and FileProvider coverage. Android Sharesheet rendering is a separate device test. */
@Suppress("DEPRECATION")
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [33])
class PreviewExportShareTest {
    private lateinit var activity: Activity
    private lateinit var bridge: PreviewExport

    @Before
    fun createActivity() {
        activity = Robolectric.buildActivity(Activity::class.java).setup().get()
        // Robolectric recreates the app data directory per test while reusing AndroidX's
        // process-static authority cache. Attach the real manifest provider for this
        // fresh runtime, as Android does once when the app process starts.
        val authority = activity.packageName + ".fileprovider"
        val providerInfo = requireNotNull(activity.packageManager.resolveContentProvider(
            authority, PackageManager.GET_META_DATA,
        ))
        FileProvider().attachInfo(activity.applicationContext, providerInfo)
        bridge = PreviewExport(activity)
    }

    private fun takeShare(): Intent {
        shadowOf(Looper.getMainLooper()).idle()
        val chooser = checkNotNull(shadowOf(activity).nextStartedActivity) {
            "No chooser started: " + (ShadowToast.getTextOfLatestToast() ?: "no bridge error")
        }
        assertEquals(Intent.ACTION_CHOOSER, chooser.action)
        val target = requireNotNull(chooser.getParcelableExtra<Intent>(Intent.EXTRA_INTENT))
        assertEquals(Intent.ACTION_SEND, target.action)
        assertFalse(target.hasExtra(Intent.EXTRA_EMAIL))
        assertNotEquals(0, target.flags and Intent.FLAG_GRANT_READ_URI_PERMISSION)
        assertEquals(1, target.clipData?.itemCount)
        assertEquals(target.getParcelableExtra<android.net.Uri>(Intent.EXTRA_STREAM),
            target.clipData?.getItemAt(0)?.uri)
        return target
    }

    private fun readZip(target: Intent): Map<String, String> {
        val uri = requireNotNull(target.clipData?.getItemAt(0)?.uri)
        assertEquals("content", uri.scheme)
        assertEquals(activity.packageName + ".fileprovider", uri.authority)
        val stream = requireNotNull(activity.contentResolver.openInputStream(uri))
        return ZipInputStream(stream).use { zip ->
            buildMap {
                var entry = zip.nextEntry
                while (entry != null) {
                    put(entry.name, zip.readBytes().toString(Charsets.UTF_8))
                    zip.closeEntry()
                    entry = zip.nextEntry
                }
            }
        }
    }

    @Test
    fun appointmentShareWithoutEmailOpensChooserAndRetainsDocument() {
        val docs = """[{"id":"d1","name":"fiche.txt","mime":"text/plain","data":"ZW1wdHk="}]"""
        bridge.shareAppointmentBundle(docs, "", "Rendez-vous fictif", "appt-1", "share")
        val target = takeShare()
        assertEquals("application/zip", target.type)
        val files = readZip(target)
        assertEquals(setOf("Documents/1-fiche.txt", "RendezVous.txt"), files.keys)
        assertEquals("empty", files["Documents/1-fiche.txt"])
        assertTrue(files.getValue("RendezVous.txt").contains("Rendez-vous fictif"))
    }

    @Test
    fun excelShareWithoutEmailOpensChooserWithWorkbook() {
        val rows = listOf("Fictif", "08:00", "", "", "", "", "", "", "", "", "")
        val payload = org.json.JSONArray().put(org.json.JSONArray(rows)).toString()
        bridge.shareExcelMode(payload, "", "share")
        val target = takeShare()
        assertEquals("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", target.type)
        assertTrue(readZip(target).getValue("xl/worksheets/sheet1.xml").contains(">Fictif<"))
    }

    @Test
    fun emailModeStillRejectsMissingRecipient() {
        bridge.shareAppointmentBundle("[]", "", "Rendez-vous fictif", "appt-1", "email")
        shadowOf(Looper.getMainLooper()).idle()
        assertNull(shadowOf(activity).nextStartedActivity)
    }
}
