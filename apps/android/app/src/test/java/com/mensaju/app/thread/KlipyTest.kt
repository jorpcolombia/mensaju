package com.mensaju.app.thread

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class KlipyTest {
    private val body = """
        {"result":true,"data":{"current_page":1,"has_next":true,"data":[
          {"id":1,"slug":"hola-1","title":"  Hola  ","type":"gif","file":{
            "md":{"webp":{"url":"https://static.klipy.com/md.webp","width":220,"height":160},"gif":{"url":"https://static.klipy.com/md.gif","width":220,"height":160}},
            "sm":{"webp":{"url":"https://static.klipy.com/sm.webp","width":110,"height":80}}}},
          {"id":2,"slug":"solo-gif","type":"sticker","file":{"hd":{"gif":{"url":"https://static.klipy.com/hd.gif","width":0,"height":0}}}},
          {"id":3,"slug":"nada","type":"gif"}
        ]}}
    """.trimIndent()

    @Test
    fun keepsKlipysOrder() {
        val page = Klipy.parse(body)
        assertEquals(listOf("hola-1", "solo-gif", "nada"), page.items.map { it.slug })
        assertTrue(page.hasNext)
    }

    @Test(expected = java.io.IOException::class)
    fun aFailedAnswerIsAnError() {
        Klipy.parse("""{"result":false}""")
    }

    @Test
    fun picksTheMediumWebpAndAThumbnail() {
        val item = Klipy.parse(body).items[0]
        assertEquals("https://static.klipy.com/sm.webp", Klipy.thumb(item)?.url)
        val pick = Klipy.pick(item, KlipyKind.GIFS)!!
        assertEquals("gif", pick.type)
        assertEquals("Hola", pick.title)
        assertEquals("https://static.klipy.com/md.webp", pick.url)
        assertEquals(220, pick.width)
        val sticker = Klipy.asSticker(pick)
        assertEquals("klipy:hola-1", sticker.id)
        assertEquals("klipy", sticker.provider)
        assertTrue(sticker.gif)
    }

    @Test
    fun fallsBackToOtherSizesAndFormats() {
        val items = Klipy.parse(body).items
        val pick = Klipy.pick(items[1], KlipyKind.STICKERS)!!
        assertEquals("sticker", pick.type)
        assertEquals("https://static.klipy.com/hd.gif", pick.url)
        assertNull(pick.width)
        assertNull(pick.title)
        assertNull(Klipy.pick(items[2], KlipyKind.GIFS))
    }
}
