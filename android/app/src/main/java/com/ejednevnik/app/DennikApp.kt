package com.ejednevnik.app

import android.app.Application
import androidx.appcompat.app.AppCompatDelegate

class DennikApp : Application() {
    override fun onCreate() {
        super.onCreate()
        AppCompatDelegate.setDefaultNightMode(AppCompatDelegate.MODE_NIGHT_YES)
    }
}
