# The methods the pages call (window.SavOfficeAndroid): kept when an app is minified
-keepclassmembers class com.saverio.savoffice.SavOfficeActivity$Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
