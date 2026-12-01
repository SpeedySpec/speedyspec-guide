<?php
// The two versions a secret keeps: the value set last, and the value it replaced, kept for rotation.
use SpeedySpec\Secrets\SecretVersion;

return array( SecretVersion::CURRENT, SecretVersion::PREVIOUS );
